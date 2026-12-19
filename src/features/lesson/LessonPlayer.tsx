import { useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  advance,
  buildLessonPlan,
  buildReviewPlan,
  currentStep,
  isComplete,
  itemResults,
  mistakes,
  progress,
  score,
  startSession,
  submitAnswer,
  type ItemResult,
  type LessonContent,
  type Response,
  type SessionState,
} from '../../engine'
import type { Script, SupportLang } from '../../lib/sindhi'
import { lessonCopy } from './copy'
import { createLookup, LessonViewContext, useLessonView, type LessonView } from './lessonContext'
import { ExerciseStep, TeachStep, TipStep } from './steps'
import { useLessonAudio } from './useLessonAudio'

type Action = { type: 'submit'; response: Response } | { type: 'advance' }

function reducer(state: SessionState, action: Action): SessionState {
  return action.type === 'submit' ? submitAnswer(state, action.response) : advance(state)
}

export interface LessonPlayerProps {
  /** `review`: one recall exercise per item, no teaching cards. */
  mode?: 'lesson' | 'review'
  content: LessonContent
  title: string
  /** Fixed per run so the plan is reproducible; a new seed means a fresh shuffle. */
  seed: number
  script: Script
  showRoman: boolean
  /** Exercises hide romanization until the learner asks for a hint. */
  hintsOnRequest?: boolean
  lang: SupportLang
  audioUrl: (path: string) => string
  /** Rendered in the header next to the progress bar (e.g. a script toggle). */
  headerExtra?: ReactNode
  /** Omit to hide "Practice again" on the end screen. */
  onRestart?: () => void
  /**
   * Called once when the last exercise is answered, with accuracy 0–100 and,
   * per item, whether it was right on the first try.
   */
  onComplete?: (score: number, items: ItemResult[]) => void
  /** Save state of this run, shown on the end screen. */
  saveStatus?: SaveStatus
}

export type SaveStatus =
  | { state: 'saving' }
  | { state: 'saved'; xpEarned: number; streak: number }
  | { state: 'queued' }
  | { state: 'failed' }

export function LessonPlayer({
  mode = 'lesson',
  content,
  title,
  seed,
  script,
  showRoman,
  hintsOnRequest = false,
  lang,
  audioUrl,
  headerExtra,
  onRestart,
  onComplete,
  saveStatus,
}: LessonPlayerProps) {
  const plan = useMemo(
    () => (mode === 'review' ? buildReviewPlan : buildLessonPlan)(content, { seed }),
    [mode, content, seed],
  )
  const [state, dispatch] = useReducer(reducer, plan, (p) => startSession(p, seed))

  const lookup = useMemo(() => createLookup(content), [content])
  const audioPaths = useMemo(() => collectAudio(content), [content])
  const play = useLessonAudio(audioPaths, audioUrl)
  const copy = lessonCopy[lang]
  const view = useMemo<LessonView>(
    () => ({ script, showRoman, hintsOnRequest, lang, copy, lookup, play }),
    [script, showRoman, hintsOnRequest, lang, copy, lookup, play],
  )

  const done = isComplete(state)
  const finalScore = score(state)
  const labels =
    mode === 'review'
      ? { quit: copy.review.quit, progress: copy.review.progress, complete: copy.review.complete }
      : { quit: copy.quit, progress: copy.progress, complete: copy.complete }
  const reported = useRef(false)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => {
    onCompleteRef.current = onComplete
  })
  useEffect(() => {
    // Exactly once per run (the ref also absorbs StrictMode's double effect).
    if (!done || reported.current) return
    reported.current = true
    onCompleteRef.current?.(finalScore, itemResults(state))
  }, [done, finalScore, state])

  const step = currentStep(state)
  const percent = Math.round(progress(state) * 100)

  return (
    <LessonViewContext.Provider value={view}>
      <div className="lesson">
        <header className="lesson__top">
          <Link to="/home" className="lesson__quit" aria-label={labels.quit}>
            ✕
          </Link>
          <div
            className="progress"
            role="progressbar"
            aria-label={labels.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className="progress__fill" style={{ width: `${percent}%` }} />
          </div>
          {headerExtra}
        </header>
        <h1 className="visually-hidden">{title}</h1>

        {done || !step ? (
          <LessonComplete
            title={labels.complete}
            accuracy={finalScore}
            mistakes={mistakes(state)}
            saveStatus={saveStatus}
            onRestart={onRestart}
          />
        ) : step.type === 'tip' ? (
          <TipStep
            key={state.index}
            tip={step.tip}
            onContinue={() => dispatch({ type: 'advance' })}
          />
        ) : step.type === 'teach' ? (
          <TeachStep
            key={state.index}
            item={step.item}
            onContinue={() => dispatch({ type: 'advance' })}
          />
        ) : (
          <ExerciseStep
            key={state.index}
            exercise={step.exercise}
            feedback={state.feedback}
            onSubmit={(response) => dispatch({ type: 'submit', response })}
            onContinue={() => dispatch({ type: 'advance' })}
          />
        )}
      </div>
    </LessonViewContext.Provider>
  )
}

function LessonComplete({
  title,
  accuracy,
  mistakes,
  saveStatus,
  onRestart,
}: {
  title: string
  accuracy: number
  mistakes: number
  saveStatus?: SaveStatus
  onRestart?: () => void
}) {
  const { copy } = useLessonView()
  return (
    <section className="lesson__stage complete" aria-labelledby="complete-title">
      <p className="complete__badge" aria-hidden="true">
        🎉
      </p>
      <h2 id="complete-title" className="complete__title">
        {title}
      </h2>
      <dl className="complete__stats">
        {saveStatus?.state === 'saved' && (
          <>
            <div className="complete__stat--xp">
              <dt>{copy.xpEarned}</dt>
              <dd>+{saveStatus.xpEarned}</dd>
            </div>
            <div className="complete__stat--streak">
              <dt>{copy.streak}</dt>
              <dd>
                <span aria-hidden="true">🔥 </span>
                {saveStatus.streak}
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>{copy.accuracy}</dt>
          <dd>{accuracy}%</dd>
        </div>
        <div>
          <dt>{copy.mistakes}</dt>
          <dd>{mistakes}</dd>
        </div>
      </dl>
      <SaveNotice status={saveStatus} />
      <div className="complete__actions">
        <Link to="/home" className="button button--primary" autoFocus>
          {copy.backHome}
        </Link>
        {onRestart && (
          <button type="button" className="button" onClick={onRestart}>
            {copy.again}
          </button>
        )}
      </div>
    </section>
  )
}

function SaveNotice({ status }: { status?: SaveStatus }) {
  const { copy } = useLessonView()
  if (!status || status.state === 'saved') return null
  const text = { saving: copy.saving, queued: copy.savedOffline, failed: copy.saveFailed }[
    status.state
  ]
  const tone = status.state === 'failed' ? 'notice--error' : 'notice--info'
  return (
    <p className={`notice ${tone}`} role="status">
      {text}
    </p>
  )
}

/** Every clip the lesson can play, for preloading. */
function collectAudio(content: LessonContent): string[] {
  const paths = new Set<string>()
  for (const item of content.items) {
    const path =
      item.kind === 'letter'
        ? item.letter.audioPath
        : item.kind === 'word'
          ? item.word.audioPath
          : item.sentence.audioPath
    if (path) paths.add(path)
  }
  for (const word of content.distractorPool.words) if (word.audioPath) paths.add(word.audioPath)
  return [...paths].sort()
}
