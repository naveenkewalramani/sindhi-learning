import { describe, expect, it } from 'vitest'
import { alphabetLesson, greetingsLesson, iAmFine, words, wordsById } from './fixtures'
import { buildReviewPlan, exerciseItem, MAX_REVIEW_ITEMS } from './generate'
import {
  advance,
  currentStep,
  isComplete,
  itemResults,
  startSession,
  submitAnswer,
} from './session'
import type { SessionState } from './session'
import type { Exercise, LessonContent, Response, Step } from './types'

const exercises = (plan: Step[]) =>
  plan.map((s) => {
    if (s.type !== 'exercise') throw new Error('review plans have no teaching cards')
    return s.exercise
  })

const mixed: LessonContent = {
  items: [
    ...alphabetLesson.items.slice(0, 3),
    ...greetingsLesson.items,
    { kind: 'sentence', sentence: iAmFine },
  ],
  distractorPool: { letters: [], words: words.slice(4) },
  wordsById,
}

function answer(exercise: Exercise, right: boolean): Response {
  if (exercise.type === 'build-sentence') {
    return {
      type: 'build',
      wordIds: right ? exercise.answerWordIds : [...exercise.answerWordIds].reverse(),
    }
  }
  const wrong = exercise.optionIds.find((id) => id !== exercise.answerId) as number
  return { type: 'choice', optionId: right ? exercise.answerId : wrong }
}

/** Plays the session; `wrongFirst` items are missed once, then answered. */
function play(state: SessionState, wrongFirst: Set<string>): SessionState {
  const missed = new Set<string>()
  while (!isComplete(state)) {
    const step = currentStep(state)
    if (step?.type !== 'exercise') throw new Error('expected an exercise')
    const item = exerciseItem(step.exercise)
    const key = `${item.kind}:${item.id}`
    const right = !wrongFirst.has(key) || missed.has(key)
    if (!right) missed.add(key)
    state = advance(submitAnswer(state, answer(step.exercise, right)))
  }
  return state
}

describe('buildReviewPlan', () => {
  it('asks about each due item exactly once, with no teaching cards', () => {
    const plan = exercises(buildReviewPlan(mixed, { seed: 7 }))
    const asked = plan.map((e) => `${exerciseItem(e).kind}:${exerciseItem(e).id}`).sort()
    expect(asked).toEqual(
      [
        'letter:1',
        'letter:2',
        'letter:3',
        'word:1',
        'word:2',
        'word:3',
        'word:4',
        'sentence:1',
      ].sort(),
    )
  })

  it('is reproducible from its seed and varies across seeds', () => {
    expect(buildReviewPlan(mixed, { seed: 3 })).toEqual(buildReviewPlan(mixed, { seed: 3 }))
    const types = new Set(
      Array.from({ length: 20 }, (_, seed) =>
        exercises(buildReviewPlan(greetingsLesson, { seed }))
          .map((e) => e.type)
          .join(),
      ),
    )
    expect(types.size).toBeGreaterThan(1)
  })

  it('uses listening only for words that have audio', () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const e of exercises(buildReviewPlan(greetingsLesson, { seed }))) {
        if (e.type === 'listen-pick') expect(wordsById.get(e.promptId)?.audioPath).not.toBeNull()
      }
    }
  })

  it(`caps a session at ${MAX_REVIEW_ITEMS} items`, () => {
    const many: LessonContent = {
      ...greetingsLesson,
      items: Array.from({ length: 20 }, (_, i) => ({
        kind: 'word' as const,
        word: {
          ...words[0]!,
          id: 100 + i,
          arabic: `w${i}`,
          devanagari: `d${i}`,
          roman: `r${i}`,
          meaningEn: `m${i}`,
          meaningHi: `h${i}`,
        },
      })),
    }
    expect(buildReviewPlan(many, { seed: 1 })).toHaveLength(MAX_REVIEW_ITEMS)
  })
})

describe('itemResults', () => {
  it('marks an item wrong if it was missed on the first try, even after a retry', () => {
    const plan = buildReviewPlan(mixed, { seed: 11 })
    const done = play(startSession(plan, 11), new Set(['word:2', 'sentence:1']))
    const results = itemResults(done)
    expect(results).toHaveLength(8)
    expect(
      results
        .filter((r) => !r.correct)
        .map((r) => `${r.kind}:${r.id}`)
        .sort(),
    ).toEqual(['sentence:1', 'word:2'])
  })

  it('leaves out items not answered yet', () => {
    const plan = buildReviewPlan(greetingsLesson, { seed: 2 })
    const first = plan[0]
    if (first?.type !== 'exercise') throw new Error('expected an exercise')
    const state = submitAnswer(startSession(plan, 2), answer(first.exercise, true))
    expect(itemResults(state)).toEqual([{ ...exerciseItem(first.exercise), correct: true }])
  })
})
