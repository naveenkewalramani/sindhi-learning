import { useMemo, useReducer, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  advance,
  buildLessonPlan,
  currentStep,
  isComplete,
  mistakes,
  progress,
  score,
  startSession,
  submitAnswer,
  type LessonContent,
  type Response,
  type SessionState,
} from '../../engine'
import type { Script, SupportLang } from '../../lib/sindhi'
import { lessonCopy } from './copy'
import { createLookup, LessonViewContext, useLessonView, type LessonView } from './lessonContext'
import { ExerciseStep, TeachStep } from './steps'
import { useLessonAudio } from './useLessonAudio'

type Action = { type: 'submit'; response: Response } | { type: 'advance' }

function reducer(state: SessionState, action: Action): SessionState {
  return action.type === 'submit' ? submitAnswer(state, action.response) : advance(state)
}

export interface LessonPlayerProps {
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
  onRestart: () => void
}

export function LessonPlayer({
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
}: LessonPlayerProps) {
  const plan = useMemo(() => buildLessonPlan(content, { seed }), [content, seed])
  const [state, dispatch] = useReducer(reducer, plan, (p) => startSession(p, seed))

  const lookup = useMemo(() => createLookup(content), [content])
  const audioPaths = useMemo(() => collectAudio(content), [content])
  const play = useLessonAudio(audioPaths, audioUrl)
  const copy = lessonCopy[lang]
  const view = useMemo<LessonView>(
    () => ({ script, showRoman, hintsOnRequest, lang, copy, lookup, play }),
    [script, showRoman, hintsOnRequest, lang, copy, lookup, play],
  )

  const step = currentStep(state)
  const percent = Math.round(progress(state) * 100)

  return (
    <LessonViewContext.Provider value={view}>
      <div className="lesson">
        <header className="lesson__top">
          <Link to="/home" className="lesson__quit" aria-label={copy.quit}>
            ✕
          </Link>
          <div
            className="progress"
            role="progressbar"
            aria-label={copy.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className="progress__fill" style={{ width: `${percent}%` }} />
          </div>
          {headerExtra}
        </header>
        <h1 className="visually-hidden">{title}</h1>

        {isComplete(state) || !step ? (
          <LessonComplete
            accuracy={score(state)}
            mistakes={mistakes(state)}
            onRestart={onRestart}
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
  accuracy,
  mistakes,
  onRestart,
}: {
  accuracy: number
  mistakes: number
  onRestart: () => void
}) {
  const { copy } = useLessonView()
  return (
    <section className="lesson__stage complete" aria-labelledby="complete-title">
      <p className="complete__badge" aria-hidden="true">
        🎉
      </p>
      <h2 id="complete-title" className="complete__title">
        {copy.complete}
      </h2>
      <dl className="complete__stats">
        <div>
          <dt>{copy.accuracy}</dt>
          <dd>{accuracy}%</dd>
        </div>
        <div>
          <dt>{copy.mistakes}</dt>
          <dd>{mistakes}</dd>
        </div>
      </dl>
      <div className="complete__actions">
        <Link to="/home" className="button button--primary" autoFocus>
          {copy.backHome}
        </Link>
        <button type="button" className="button" onClick={onRestart}>
          {copy.again}
        </button>
      </div>
    </section>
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
