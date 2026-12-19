import { describe, expect, it } from 'vitest'
import { alphabetLesson, greetingsLesson, sentenceLesson, wordsById } from './fixtures'
import {
  buildLessonPlan,
  buildReviewPlan,
  MAX_EXERCISES,
  OPTION_COUNT,
  shuffleAwayFromAnswer,
} from './generate'
import type { ChoiceExercise, Exercise, LessonContent, Step } from './types'

const exercises = (steps: Step[]): Exercise[] =>
  steps.flatMap((s) => (s.type === 'exercise' ? [s.exercise] : []))

const itemOf = (e: Exercise): string =>
  e.type === 'build-sentence' ? `sentence:${e.sentenceId}` : `${e.itemKind}:${e.promptId}`

const lessons: [string, LessonContent][] = [
  ['alphabet', alphabetLesson],
  ['greetings', greetingsLesson],
  ['sentence', sentenceLesson],
]

describe.each(lessons)('buildLessonPlan — %s lesson', (_name, lesson) => {
  const plan = buildLessonPlan(lesson, { seed: 123 })

  it('is deterministic for a given seed', () => {
    expect(buildLessonPlan(lesson, { seed: 123 })).toEqual(plan)
  })

  it(`never exceeds ${MAX_EXERCISES} exercises`, () => {
    expect(exercises(plan).length).toBeLessThanOrEqual(MAX_EXERCISES)
  })

  it('teaches each item before testing it', () => {
    const taught = new Set<string>()
    for (const step of plan) {
      if (step.type === 'teach') taught.add(`${step.item.kind}:${step.item.id}`)
      else if (step.type === 'exercise')
        expect(taught, itemOf(step.exercise)).toContain(itemOf(step.exercise))
    }
  })

  it('tests every item at least once', () => {
    const tested = new Set(exercises(plan).map(itemOf))
    for (const item of lesson.items) {
      const id =
        item.kind === 'letter'
          ? item.letter.id
          : item.kind === 'word'
            ? item.word.id
            : item.sentence.id
      expect(tested).toContain(`${item.kind}:${id}`)
    }
  })

  it('gives every choice exercise unique options with the answer exactly once', () => {
    for (const e of exercises(plan).filter(
      (x): x is ChoiceExercise => x.type !== 'build-sentence',
    )) {
      expect(new Set(e.optionIds).size).toBe(e.optionIds.length)
      expect(e.optionIds.filter((id) => id === e.answerId)).toHaveLength(1)
      expect(e.optionIds.length).toBeLessThanOrEqual(OPTION_COUNT)
      expect(e.optionIds.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('uses unique exercise ids', () => {
    const ids = exercises(plan).map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('buildLessonPlan — ordering and content rules', () => {
  it('puts recognition before production for each item', () => {
    const plan = exercises(buildLessonPlan(greetingsLesson, { seed: 9 }))
    for (const item of greetingsLesson.items) {
      if (item.kind !== 'word') continue
      const forItem = plan.filter((e) => itemOf(e) === `word:${item.word.id}`).map((e) => e.type)
      expect(forItem[0]).toBe('word-to-meaning')
    }
  })

  it('only creates listen-pick for words that have audio', () => {
    const plan = exercises(buildLessonPlan(greetingsLesson, { seed: 5, maxExercises: 50 }))
    const listened = plan
      .filter((e) => e.type === 'listen-pick')
      .map((e) => (e as ChoiceExercise).promptId)
    expect(listened.sort()).toEqual([1, 2]) // only words 1 and 2 have audioPath in fixtures
  })

  it('spreads practice across items before repeating any item', () => {
    // Budget of 6: 4 recognition + 2 practice -> the 2 practice exercises are for different items.
    const plan = exercises(buildLessonPlan(greetingsLesson, { seed: 3, maxExercises: 6 }))
    const practice = plan.slice(4).map(itemOf)
    expect(new Set(practice).size).toBe(practice.length)
  })

  it('builds the sentence last with all its words plus 2–3 decoy tiles', () => {
    const plan = exercises(buildLessonPlan(sentenceLesson, { seed: 11 }))
    const last = plan.at(-1)
    expect(last?.type).toBe('build-sentence')
    if (last?.type !== 'build-sentence') return

    const tileWords = last.tiles.map((t) => t.wordId)
    for (const id of last.answerWordIds) expect(tileWords).toContain(id)
    const decoys = tileWords.length - last.answerWordIds.length
    expect(decoys).toBeGreaterThanOrEqual(2)
    expect(decoys).toBeLessThanOrEqual(3)
    expect(new Set(last.tiles.map((t) => t.key)).size).toBe(last.tiles.length)
  })

  it('never starts tiles in the answer order', () => {
    for (let seed = 0; seed < 200; seed++) {
      const last = exercises(buildLessonPlan(sentenceLesson, { seed })).at(-1)
      if (last?.type !== 'build-sentence') throw new Error('expected build-sentence')
      const firstWords = last.tiles.slice(0, last.answerWordIds.length).map((t) => t.wordId)
      expect(firstWords).not.toEqual(last.answerWordIds)
    }
  })

  it('throws a clear error when a sentence references a missing word', () => {
    const broken: LessonContent = {
      ...sentenceLesson,
      wordsById: new Map([...wordsById].filter(([id]) => id !== 9)),
    }
    expect(() => buildLessonPlan(broken, { seed: 1 })).toThrow(/missing word 9/)
  })

  it('skips a choice exercise when there is nothing to choose between', () => {
    const lonely: LessonContent = { ...alphabetLesson, items: alphabetLesson.items.slice(0, 1) }
    const plan = buildLessonPlan(lonely, { seed: 1 })
    expect(plan).toEqual([{ type: 'teach', item: { kind: 'letter', id: 1 } }])
  })
})

describe('shuffleAwayFromAnswer', () => {
  // An RNG stuck near 1 makes Fisher–Yates return the input unchanged: worst case.
  const identityRng = () => 0.9999
  const tiles = (ids: number[]) => ids.map((wordId, i) => ({ key: `t${i}`, wordId }))
  const startWords = (out: { wordId: number }[], n: number) => out.slice(0, n).map((t) => t.wordId)

  it('breaks answer order even when the shuffle does nothing', () => {
    const out = shuffleAwayFromAnswer(tiles([8, 9, 10, 1, 2]), [8, 9, 10], identityRng)
    expect(startWords(out, 3)).not.toEqual([8, 9, 10])
    expect(out).toHaveLength(5)
  })

  it('handles sentences that start with a repeated word', () => {
    const out = shuffleAwayFromAnswer(tiles([2, 2, 3, 4]), [2, 2, 3], identityRng)
    expect(startWords(out, 3)).not.toEqual([2, 2, 3])
  })
})

describe('grammar tips', () => {
  const tip = { en: [{ text: 'Verbs go last.' }], hi: [{ text: 'क्रिया आख़िर में।' }] }

  it('opens the lesson with the tip, then teaches as before', () => {
    const plain = buildLessonPlan(greetingsLesson, { seed: 7 })
    const withTip = buildLessonPlan({ ...greetingsLesson, tip }, { seed: 7 })
    expect(withTip[0]).toEqual({ type: 'tip', tip })
    expect(withTip.slice(1)).toEqual(plain)
  })

  it('never shows tips in a review', () => {
    const plan = buildReviewPlan({ ...greetingsLesson, tip }, { seed: 7 })
    expect(plan.some((s) => s.type === 'tip')).toBe(false)
  })
})
