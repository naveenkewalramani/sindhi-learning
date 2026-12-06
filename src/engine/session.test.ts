import { describe, expect, it } from 'vitest'
import { greetingsLesson, sentenceLesson } from './fixtures'
import { buildLessonPlan } from './generate'
import {
  advance,
  currentStep,
  isComplete,
  isCorrect,
  mistakes,
  progress,
  score,
  startSession,
  submitAnswer,
  type SessionState,
} from './session'
import type { BuildSentenceExercise, Exercise, Response } from './types'

const SEED = 77

function rightAnswer(e: Exercise): Response {
  return e.type === 'build-sentence'
    ? { type: 'build', wordIds: e.answerWordIds }
    : { type: 'choice', optionId: e.answerId }
}

function wrongAnswer(e: Exercise): Response {
  return e.type === 'build-sentence'
    ? { type: 'build', wordIds: [...e.answerWordIds].reverse() }
    : { type: 'choice', optionId: e.optionIds.find((id) => id !== e.answerId) as number }
}

/** Plays the whole session; `shouldMiss` decides which first attempts to get wrong. */
function play(state: SessionState, shouldMiss: (e: Exercise) => boolean): SessionState {
  const missedOnce = new Set<string>()
  for (let guard = 0; !isComplete(state) && guard < 500; guard++) {
    const step = currentStep(state)
    if (step?.type === 'exercise') {
      const e = step.exercise
      const miss = shouldMiss(e) && !missedOnce.has(e.id)
      if (miss) missedOnce.add(e.id)
      state = submitAnswer(state, miss ? wrongAnswer(e) : rightAnswer(e))
    }
    state = advance(state)
  }
  return state
}

const plan = buildLessonPlan(greetingsLesson, { seed: SEED })
const exerciseCount = plan.filter((s) => s.type === 'exercise').length

describe('lesson session', () => {
  it('completes with 100% when everything is right first time', () => {
    const end = play(startSession(plan, SEED), () => false)
    expect(isComplete(end)).toBe(true)
    expect(end.steps).toHaveLength(plan.length)
    expect(score(end)).toBe(100)
  })

  it('re-queues a wrong answer at the end and only completes once it is right', () => {
    let state = startSession(plan, SEED)
    while (currentStep(state)?.type !== 'exercise') state = advance(state)
    const first = currentStep(state)
    if (first?.type !== 'exercise') throw new Error('expected exercise')

    state = submitAnswer(state, wrongAnswer(first.exercise))
    expect(state.feedback).toEqual({ exerciseId: first.exercise.id, correct: false })
    expect(state.steps).toHaveLength(plan.length + 1)
    const requeued = state.steps.at(-1)
    expect(requeued?.type === 'exercise' && requeued.exercise.id).toBe(first.exercise.id)

    const end = play(advance(state), () => false)
    expect(isComplete(end)).toBe(true)
    expect(end.outcomes[first.exercise.id]).toEqual({ firstTryCorrect: false, attempts: 2 })
  })

  it('scores by first-try accuracy', () => {
    let missed = 0
    const end = play(startSession(plan, SEED), () => missed++ < 3)
    expect(score(end)).toBe(Math.round(((exerciseCount - 3) / exerciseCount) * 100))
  })

  it('will not advance past an unanswered exercise', () => {
    let state = startSession(plan, SEED)
    while (currentStep(state)?.type !== 'exercise') state = advance(state)
    expect(advance(state)).toBe(state)
  })

  it('ignores a second submission while feedback is showing', () => {
    let state = startSession(plan, SEED)
    while (currentStep(state)?.type !== 'exercise') state = advance(state)
    const step = currentStep(state)
    if (step?.type !== 'exercise') throw new Error('expected exercise')
    state = submitAnswer(state, wrongAnswer(step.exercise))
    expect(submitAnswer(state, rightAnswer(step.exercise))).toBe(state)
  })

  it('is reproducible: same seed and answers give identical end state', () => {
    const a = play(startSession(plan, SEED), (e) => e.id.startsWith('meaning'))
    const b = play(startSession(plan, SEED), (e) => e.id.startsWith('meaning'))
    expect(a).toEqual(b)
  })
})

describe('isCorrect — sentence building', () => {
  const build = buildLessonPlan(sentenceLesson, { seed: 1 })
    .flatMap((s) => (s.type === 'exercise' ? [s.exercise] : []))
    .find((e): e is BuildSentenceExercise => e.type === 'build-sentence') as BuildSentenceExercise

  it('accepts the exact word order', () => {
    expect(isCorrect(build, { type: 'build', wordIds: [8, 9, 10] })).toBe(true)
  })

  it('rejects wrong order, missing words, and extra words', () => {
    expect(isCorrect(build, { type: 'build', wordIds: [9, 8, 10] })).toBe(false)
    expect(isCorrect(build, { type: 'build', wordIds: [8, 9] })).toBe(false)
    expect(isCorrect(build, { type: 'build', wordIds: [8, 9, 10, 1] })).toBe(false)
  })

  it('treats duplicate-word tiles as interchangeable (compares word ids, not tile keys)', () => {
    const repeated: BuildSentenceExercise = {
      ...build,
      tiles: [
        { key: 'a', wordId: 2 },
        { key: 'b', wordId: 2 },
      ],
      answerWordIds: [2, 2],
    }
    expect(isCorrect(repeated, { type: 'build', wordIds: [2, 2] })).toBe(true)
  })

  it('rejects a choice response for a build exercise', () => {
    expect(isCorrect(build, { type: 'choice', optionId: 8 })).toBe(false)
  })
})

describe('progress', () => {
  const plan = buildLessonPlan(greetingsLesson, { seed: SEED })

  it('starts at 0 and ends at 1', () => {
    const start = startSession(plan, SEED)
    expect(progress(start)).toBe(0)
    expect(progress(play(start, () => true))).toBe(1)
  })

  it('never moves backwards, even on wrong answers', () => {
    let state = startSession(plan, SEED)
    let last = 0
    const missed = new Set<string>()
    for (let guard = 0; !isComplete(state) && guard < 500; guard++) {
      const step = currentStep(state)
      if (step?.type === 'exercise') {
        const e = step.exercise
        const miss = !missed.has(e.id)
        missed.add(e.id)
        state = submitAnswer(state, miss ? wrongAnswer(e) : rightAnswer(e))
        expect(progress(state)).toBeGreaterThanOrEqual(last)
        last = progress(state)
      }
      state = advance(state)
      expect(progress(state)).toBeGreaterThanOrEqual(last)
      last = progress(state)
    }
    expect(last).toBe(1)
  })

  it('counts mistakes as re-queued steps', () => {
    const exercises = plan.filter((s) => s.type === 'exercise').length
    expect(mistakes(play(startSession(plan, SEED), () => false))).toBe(0)
    expect(mistakes(play(startSession(plan, SEED), () => true))).toBe(exercises)
  })
})
