import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ScriptText } from '../../components/ScriptText'
import type {
  BuildSentenceExercise,
  ChoiceExercise,
  Exercise,
  Feedback,
  ItemRef,
  Response,
  Tile,
  Tip,
} from '../../engine'
import { SCRIPT_META, textInScript } from '../../lib/sindhi'
import { meaning, useLessonView } from './lessonContext'

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

export function PlayButton({
  audioPath,
  large = false,
}: {
  audioPath: string | null
  large?: boolean
}) {
  const { play, copy } = useLessonView()
  if (!audioPath) return null // missing audio: hide the button, the exercise still works
  return (
    <button
      type="button"
      className={`play-button${large ? ' play-button--large' : ''}`}
      onClick={() => play(audioPath)}
      aria-label={copy.play}
    >
      <span aria-hidden="true">🔊</span>
    </button>
  )
}

/** Full item: script, romanization, meaning, audio. Used on teaching cards and in feedback. */
function ItemReveal({ item, size }: { item: ItemRef; size: 'md' | 'lg' | 'xl' }) {
  const { lookup, script, lang, copy } = useLessonView()
  if (item.kind === 'letter') {
    const letter = lookup.letter(item.id)
    return (
      <div className="reveal">
        <ScriptText text={letter} script={script} size={size} />
        <p className="reveal__meta">
          {copy.sound}: <strong lang="sd-Latn">{letter.roman}</strong> · {copy.letterName}:{' '}
          <span lang="sd-Latn">{letter.name}</span>
        </p>
        <PlayButton audioPath={letter.audioPath} />
      </div>
    )
  }
  const text = item.kind === 'word' ? lookup.word(item.id) : lookup.sentence(item.id)
  return (
    <div className="reveal">
      <ScriptText text={text} script={script} showRoman size={size} />
      <p className="reveal__meaning">{meaning(text, lang)}</p>
      <PlayButton audioPath={text.audioPath} />
    </div>
  )
}

function itemOf(exercise: Exercise): ItemRef {
  return exercise.type === 'build-sentence'
    ? { kind: 'sentence', id: exercise.sentenceId }
    : { kind: exercise.itemKind, id: exercise.promptId }
}

function audioOf(exercise: Exercise, view: ReturnType<typeof useLessonView>): string | null {
  const item = itemOf(exercise)
  if (item.kind === 'letter') return view.lookup.letter(item.id).audioPath
  if (item.kind === 'word') return view.lookup.word(item.id).audioPath
  return view.lookup.sentence(item.id).audioPath
}

/** Number keys pick an option / tile; Backspace undoes. Ignored while modifier keys are held. */
function useShortcuts(onKey: (event: KeyboardEvent) => void, enabled: boolean) {
  const handler = useRef(onKey)
  useEffect(() => {
    handler.current = onKey
  })
  useEffect(() => {
    if (!enabled) return
    const listener = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      handler.current(event)
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [enabled])
}

/** True when the browser will already handle Enter/Space for the focused element. */
function nativelyActivated(target: EventTarget | null): boolean {
  return target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement
}

function StepFooter({
  feedback,
  reveal,
  canCheck,
  formId,
  onContinue,
}: {
  feedback: Feedback | null
  reveal: ReactNode
  canCheck: boolean
  formId: string
  onContinue: () => void
}) {
  const { copy } = useLessonView()
  const state = feedback ? (feedback.correct ? 'correct' : 'incorrect') : 'idle'
  return (
    <footer className={`lesson__footer lesson__footer--${state}`}>
      <div className="lesson__footer-inner">
        <div role="status" aria-live="polite" className="feedback">
          {feedback && (
            <>
              <p className="feedback__title">{feedback.correct ? copy.correct : copy.incorrect}</p>
              {!feedback.correct && <p className="feedback__label">{copy.correctAnswer}:</p>}
              {reveal}
            </>
          )}
        </div>
        {feedback ? (
          // Focus moves here so Enter continues straight away.
          <button type="button" className="button button--primary" onClick={onContinue} autoFocus>
            {copy.continue}
          </button>
        ) : (
          <button
            type="submit"
            form={formId}
            className="button button--primary"
            disabled={!canCheck}
          >
            {copy.check}
          </button>
        )}
      </div>
    </footer>
  )
}

// ---------------------------------------------------------------------------
// Teaching card
// ---------------------------------------------------------------------------

export function TeachStep({ item, onContinue }: { item: ItemRef; onContinue: () => void }) {
  const view = useLessonView()
  const { copy } = view
  const label = { letter: copy.newLetter, word: copy.newWord, sentence: copy.newSentence }[
    item.kind
  ]
  const audio =
    item.kind === 'letter'
      ? view.lookup.letter(item.id).audioPath
      : item.kind === 'word'
        ? view.lookup.word(item.id).audioPath
        : view.lookup.sentence(item.id).audioPath

  // Hearing a new item as it appears is the point of the card.
  const { play } = view
  useEffect(() => play(audio), [audio, play])

  return (
    <>
      <section className="lesson__stage teach" aria-labelledby="teach-label">
        <p id="teach-label" className="teach__label">
          {label}
        </p>
        <ItemReveal item={item} size="xl" />
      </section>
      <footer className="lesson__footer">
        <div className="lesson__footer-inner">
          <span />
          <button type="button" className="button button--primary" onClick={onContinue} autoFocus>
            {copy.continue}
          </button>
        </div>
      </footer>
    </>
  )
}

/** A grammar note before the lesson's first item; Sindhi examples follow the learner's script. */
export function TipStep({ tip, onContinue }: { tip: Tip; onContinue: () => void }) {
  const { copy, lang, script, showRoman } = useLessonView()
  return (
    <>
      <section className="lesson__stage tip" aria-labelledby="tip-label">
        <p id="tip-label" className="teach__label">
          <span aria-hidden="true">💡 </span>
          {copy.tip}
        </p>
        <p className="tip__body">
          {tip[lang].map((segment, i) =>
            'text' in segment ? (
              <Fragment key={i}>{segment.text}</Fragment>
            ) : (
              <span key={i} className="tip__sindhi">
                <span
                  className={`sd sd--${script}`}
                  lang={SCRIPT_META[script].lang}
                  dir={SCRIPT_META[script].dir}
                >
                  {textInScript(segment.sindhi, script)}
                </span>
                {showRoman && (
                  <span className="tip__roman" lang="sd-Latn">
                    {' '}
                    ({segment.sindhi.roman})
                  </span>
                )}
              </span>
            ),
          )}
        </p>
      </section>
      <footer className="lesson__footer">
        <div className="lesson__footer-inner">
          <span />
          <button type="button" className="button button--primary" onClick={onContinue} autoFocus>
            {copy.continue}
          </button>
        </div>
      </footer>
    </>
  )
}

// ---------------------------------------------------------------------------
// Exercises
// ---------------------------------------------------------------------------

interface ExerciseStepProps {
  exercise: Exercise
  feedback: Feedback | null
  onSubmit: (response: Response) => void
  onContinue: () => void
}

export function ExerciseStep(props: ExerciseStepProps) {
  return props.exercise.type === 'build-sentence' ? (
    <BuildStep {...props} exercise={props.exercise} />
  ) : (
    <ChoiceStep {...props} exercise={props.exercise} />
  )
}

const FORM_ID = 'exercise-form'

function ChoiceStep({
  exercise,
  feedback,
  onSubmit,
  onContinue,
}: ExerciseStepProps & { exercise: ChoiceExercise }) {
  const view = useLessonView()
  const { copy, play } = view
  const [selected, setSelected] = useState<number | null>(null)
  const [hintShown, setHintShown] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const locked = feedback !== null
  const promptAudio = audioOf(exercise, view)

  // Heritage learners can often answer from the romanization alone, skipping the
  // reading practice they came for, so their hints stay hidden until asked for.
  const hasHint = view.showRoman && HINTED_TYPES.has(exercise.type)
  const hintOnRequest = hasHint && view.hintsOnRequest && !hintShown
  const showRoman = hasHint && !hintOnRequest

  // Listening exercises start by playing the sound.
  useEffect(() => {
    if (exercise.type === 'listen-pick') play(promptAudio)
  }, [exercise.type, promptAudio, play])

  // Reveal the sound once answered, so every answer is heard.
  useEffect(() => {
    if (feedback) play(promptAudio)
  }, [feedback, promptAudio, play])

  useShortcuts((event) => {
    const n = Number(event.key)
    if (Number.isInteger(n) && n >= 1 && n <= exercise.optionIds.length) {
      setSelected(exercise.optionIds[n - 1] ?? null)
    } else if (event.key.toLowerCase() === 'h' && hintOnRequest) {
      setHintShown(true)
    } else if (event.key === 'Enter' && !nativelyActivated(event.target)) {
      event.preventDefault()
      form.current?.requestSubmit()
    }
  }, !locked)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (selected !== null && !locked) onSubmit({ type: 'choice', optionId: selected })
  }

  return (
    <>
      <form id={FORM_ID} ref={form} className="lesson__stage" onSubmit={submit}>
        <fieldset className="exercise" disabled={locked}>
          <legend className="exercise__instruction">{copy.instructions[exercise.type]}</legend>
          <div className="exercise__prompt">
            <ChoicePrompt exercise={exercise} audio={promptAudio} showRoman={showRoman} />
          </div>
          {hintOnRequest && (
            <button type="button" className="hint-button" onClick={() => setHintShown(true)}>
              {copy.showHint} <kbd aria-hidden="true">H</kbd>
            </button>
          )}
          <div className="options">
            {exercise.optionIds.map((id, i) => {
              const state = !feedback
                ? ''
                : id === exercise.answerId
                  ? ' option--answer'
                  : id === selected
                    ? ' option--wrong'
                    : ''
              return (
                <label key={id} className={`option${state}`}>
                  <input
                    type="radio"
                    name="option"
                    value={id}
                    checked={selected === id}
                    onChange={() => setSelected(id)}
                  />
                  <kbd className="option__key" aria-hidden="true">
                    {i + 1}
                  </kbd>
                  <span className="option__body">
                    <OptionLabel exercise={exercise} id={id} showRoman={showRoman} />
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
      </form>
      <StepFooter
        feedback={feedback}
        reveal={<ItemReveal item={itemOf(exercise)} size="md" />}
        canCheck={selected !== null}
        formId={FORM_ID}
        onContinue={onContinue}
      />
    </>
  )
}

/** Exercise types whose script text can carry a romanized pronunciation hint. */
const HINTED_TYPES = new Set<ChoiceExercise['type']>(['word-to-meaning', 'meaning-to-word'])

function ChoicePrompt({
  exercise,
  audio,
  showRoman,
}: {
  exercise: ChoiceExercise
  audio: string | null
  showRoman: boolean
}) {
  const { lookup, script, lang } = useLessonView()
  switch (exercise.type) {
    case 'letter-to-sound':
      return <ScriptText text={lookup.letter(exercise.promptId)} script={script} size="xl" />
    case 'sound-to-letter':
      return (
        <>
          <span className="prompt-sound" lang="sd-Latn">
            {lookup.letter(exercise.promptId).roman}
          </span>
          <PlayButton audioPath={audio} />
        </>
      )
    case 'word-to-meaning':
      return (
        <>
          <ScriptText
            text={lookup.word(exercise.promptId)}
            script={script}
            showRoman={showRoman}
            size="xl"
          />
          <PlayButton audioPath={audio} />
        </>
      )
    case 'meaning-to-word':
      return (
        <span className="prompt-meaning">“{meaning(lookup.word(exercise.promptId), lang)}”</span>
      )
    case 'listen-pick':
      return <PlayButton audioPath={audio} large />
  }
}

function OptionLabel({
  exercise,
  id,
  showRoman,
}: {
  exercise: ChoiceExercise
  id: number
  showRoman: boolean
}) {
  const { lookup, script, lang } = useLessonView()
  switch (exercise.type) {
    case 'letter-to-sound':
      return <span lang="sd-Latn">{lookup.letter(id).roman}</span>
    case 'sound-to-letter':
      return <ScriptText text={lookup.letter(id)} script={script} size="lg" />
    case 'word-to-meaning':
      return <span>{meaning(lookup.word(id), lang)}</span>
    case 'meaning-to-word':
      return <ScriptText text={lookup.word(id)} script={script} showRoman={showRoman} size="md" />
    case 'listen-pick':
      // No romanization here: matching sound to script is the skill being practised.
      return <ScriptText text={lookup.word(id)} script={script} size="md" />
  }
}

function BuildStep({
  exercise,
  feedback,
  onSubmit,
  onContinue,
}: ExerciseStepProps & { exercise: BuildSentenceExercise }) {
  const view = useLessonView()
  const { copy, lookup, script, lang, play } = view
  const [answer, setAnswer] = useState<Tile[]>([])
  const form = useRef<HTMLFormElement>(null)
  const locked = feedback !== null
  const sentence = lookup.sentence(exercise.sentenceId)
  const { dir, lang: scriptLang } = SCRIPT_META[script]
  const used = new Set(answer.map((t) => t.key))

  useEffect(() => {
    if (feedback) play(sentence.audioPath)
  }, [feedback, sentence.audioPath, play])

  const add = (tile: Tile) => !locked && !used.has(tile.key) && setAnswer((a) => [...a, tile])
  const remove = (key: string) => !locked && setAnswer((a) => a.filter((t) => t.key !== key))

  useShortcuts((event) => {
    const n = Number(event.key)
    if (Number.isInteger(n) && n >= 1 && n <= exercise.tiles.length) {
      const tile = exercise.tiles[n - 1]
      if (tile) add(tile)
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      setAnswer((a) => a.slice(0, -1))
    } else if (event.key === 'Enter' && !nativelyActivated(event.target)) {
      event.preventDefault()
      form.current?.requestSubmit()
    }
  }, !locked)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (answer.length > 0 && !locked) {
      onSubmit({ type: 'build', wordIds: answer.map((t) => t.wordId) })
    }
  }

  const tileText = (tile: Tile) => {
    const word = lookup.word(tile.wordId)
    return script === 'arabic' ? word.arabic : word.devanagari
  }

  return (
    <>
      <form id={FORM_ID} ref={form} className="lesson__stage" onSubmit={submit}>
        <fieldset className="exercise" disabled={locked}>
          <legend className="exercise__instruction">{copy.buildSentence}</legend>
          <div className="exercise__prompt">
            <span className="prompt-meaning">“{meaning(sentence, lang)}”</span>
          </div>

          <div className="tiles tiles--answer" dir={dir} aria-label={copy.yourAnswer} role="group">
            {answer.map((tile) => (
              <button
                key={tile.key}
                type="button"
                className={`tile sd sd--${script}`}
                lang={scriptLang}
                onClick={() => remove(tile.key)}
                aria-label={`${copy.removeTile} ${tileText(tile)}`}
              >
                {tileText(tile)}
              </button>
            ))}
          </div>

          <div className="tiles tiles--bank" dir={dir} aria-label={copy.tileBank} role="group">
            {exercise.tiles.map((tile, i) => (
              <button
                key={tile.key}
                type="button"
                className={`tile sd sd--${script}${used.has(tile.key) ? ' tile--used' : ''}`}
                lang={scriptLang}
                disabled={used.has(tile.key)}
                onClick={() => add(tile)}
              >
                <kbd className="tile__key" aria-hidden="true">
                  {i + 1}
                </kbd>
                {tileText(tile)}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
      <StepFooter
        feedback={feedback}
        reveal={<ItemReveal item={itemOf(exercise)} size="md" />}
        canCheck={answer.length > 0}
        formId={FORM_ID}
        onContinue={onContinue}
      />
    </>
  )
}
