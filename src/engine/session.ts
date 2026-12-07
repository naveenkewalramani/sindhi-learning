import { exerciseItem } from './generate'
import { createRng, shuffle } from './rng'
import type { Exercise, ItemRef, Response, Step } from './types'

export interface Outcome {
  firstTryCorrect: boolean
  attempts: number
}

export interface Feedback {
  exerciseId: string
  correct: boolean
}

/**
 * Immutable lesson session — designed for `useReducer`.
 * Flow per exercise: submitAnswer() sets feedback, advance() moves on.
 * A wrong answer re-queues the exercise at the end (options reshuffled),
 * so the lesson only completes once every exercise has been answered correctly.
 */
export interface SessionState {
  readonly steps: readonly Step[]
  readonly index: number
  readonly outcomes: Readonly<Record<string, Outcome>>
  readonly feedback: Feedback | null
  readonly seed: number
  /** Step count before any wrong answers were re-queued. */
  readonly planLength: number
}

export function startSession(plan: readonly Step[], seed: number): SessionState {
  return { steps: plan, index: 0, outcomes: {}, feedback: null, seed, planLength: plan.length }
}

export function currentStep(state: SessionState): Step | undefined {
  return state.steps[state.index]
}

export function isComplete(state: SessionState): boolean {
  return state.index >= state.steps.length
}

export function isCorrect(exercise: Exercise, response: Response): boolean {
  if (exercise.type === 'build-sentence') {
    // Compare word ids, not tile keys, so duplicate-word tiles are interchangeable.
    return (
      response.type === 'build' &&
      response.wordIds.length === exercise.answerWordIds.length &&
      response.wordIds.every((id, i) => id === exercise.answerWordIds[i])
    )
  }
  return response.type === 'choice' && response.optionId === exercise.answerId
}

export function submitAnswer(state: SessionState, response: Response): SessionState {
  const step = currentStep(state)
  if (!step || step.type !== 'exercise' || state.feedback) return state

  const { exercise } = step
  const correct = isCorrect(exercise, response)
  const previous = state.outcomes[exercise.id]
  const outcome: Outcome = {
    firstTryCorrect: previous ? previous.firstTryCorrect : correct,
    attempts: (previous?.attempts ?? 0) + 1,
  }

  const steps = correct
    ? state.steps
    : [...state.steps, { type: 'exercise' as const, exercise: reshuffled(exercise, state) }]

  return {
    ...state,
    steps,
    outcomes: { ...state.outcomes, [exercise.id]: outcome },
    feedback: { exerciseId: exercise.id, correct },
  }
}

/** Moves past a teaching card, or past an exercise whose feedback is showing. */
export function advance(state: SessionState): SessionState {
  const step = currentStep(state)
  if (!step) return state
  if (step.type === 'exercise' && !state.feedback) return state // must answer first
  return { ...state, index: state.index + 1, feedback: null }
}

/** Number of wrong answers so far (each one re-queued a step). */
export function mistakes(state: SessionState): number {
  return state.steps.length - state.planLength
}

/**
 * Share of the original plan finished (0–1). Re-queued retries don't count as new
 * work, so the bar never moves backwards when the learner gets something wrong.
 */
export function progress(state: SessionState): number {
  if (state.planLength === 0) return 1
  const pendingWrong = state.feedback && !state.feedback.correct ? 1 : 0
  const passedWrong = mistakes(state) - pendingWrong
  const answeredNow = state.feedback?.correct ? 1 : 0
  const done = state.index - passedWrong + answeredNow
  return Math.min(1, Math.max(0, done / state.planLength))
}

/** Percentage of exercises answered correctly on the first try (0–100). */
export function score(state: SessionState): number {
  const outcomes = Object.values(state.outcomes)
  if (outcomes.length === 0) return 100
  const firstTry = outcomes.filter((o) => o.firstTryCorrect).length
  return Math.round((firstTry / outcomes.length) * 100)
}

export type ItemResult = ItemRef & { correct: boolean }

/**
 * Per item: was every exercise about it answered right on the first try?
 * Items whose exercises were never answered are left out. Order follows the plan.
 */
export function itemResults(state: SessionState): ItemResult[] {
  const byItem = new Map<string, ItemResult>()
  for (const step of state.steps.slice(0, state.planLength)) {
    if (step.type !== 'exercise') continue
    const outcome = state.outcomes[step.exercise.id]
    if (!outcome) continue
    const item = exerciseItem(step.exercise)
    const key = `${item.kind}:${item.id}`
    const previous = byItem.get(key)
    byItem.set(key, { ...item, correct: (previous?.correct ?? true) && outcome.firstTryCorrect })
  }
  return [...byItem.values()]
}

/** Re-queued copy with a new option/tile order, derived deterministically from the seed. */
function reshuffled(exercise: Exercise, state: SessionState): Exercise {
  const rng = createRng(state.seed + state.steps.length)
  return exercise.type === 'build-sentence'
    ? { ...exercise, tiles: shuffle(exercise.tiles, rng) }
    : { ...exercise, optionIds: shuffle(exercise.optionIds, rng) }
}
