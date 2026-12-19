import { describe, expect, it } from 'vitest'
import { tinyCourse } from './fixtures'
import { indexCourse } from './model'
import { toSyncPayload } from './payload'
import { reviewSections } from './reviewSheet'
import { MAX_TIP_LENGTH, parseTipText, resolveTip, strayBraces } from './tips'
import type { Course, LessonSpec } from './types'
import { validateCourse } from './validate'

const basics = (c: Course): LessonSpec => c.units[1]!.lessons[0]!
const withTip = (tip: LessonSpec['tip'], slug = 'basics') => {
  const course = tinyCourse()
  const lesson = course.units.flatMap((u) => u.lessons).find((l) => l.slug === slug)!
  lesson.tip = tip
  return course
}
const goodTip = { en: 'Verbs go last: {word:i} {word:am}.', hi: 'क्रिया आख़िर में: {word:am}।' }

describe('parseTipText', () => {
  it('splits text and placeholders, in order', () => {
    expect(parseTipText('Say {word:i} then {letter:alif}!')).toEqual([
      { text: 'Say ' },
      { ref: { kind: 'word', key: 'i' } },
      { text: ' then ' },
      { ref: { kind: 'letter', key: 'alif' } },
      { text: '!' },
    ])
  })

  it('handles text with no placeholders and back-to-back placeholders', () => {
    expect(parseTipText('Plain')).toEqual([{ text: 'Plain' }])
    expect(parseTipText('{word:i}{word:am}')).toEqual([
      { ref: { kind: 'word', key: 'i' } },
      { ref: { kind: 'word', key: 'am' } },
    ])
  })

  it.each([
    ['{word:I}', true],
    ['{wrd:i}', true],
    ['{word:i', true],
    ['a } b', true],
    ['{word:i-am} and {letter:be}', false],
  ])('strayBraces(%s) = %s', (text, expected) => {
    expect(strayBraces(text)).toBe(expected)
  })
})

describe('tips in validateCourse', () => {
  it('accepts a tip about words this lesson teaches', () => {
    expect(validateCourse(withTip(goodTip))).toEqual([])
  })

  it('rejects a tip that mentions a word not taught yet', () => {
    const course = withTip({ en: 'See {word:father}', hi: 'देखें {word:father}' }, 'letters-2')
    expect(validateCourse(course)).toContainEqual(
      'lesson letters-2 tip: word:father is not taught by this lesson yet',
    )
  })

  it('rejects unknown keys, malformed placeholders, empty and long text', () => {
    expect(validateCourse(withTip({ ...goodTip, en: 'See {word:nope}' }))).toContainEqual(
      'lesson basics tip: word:nope is not taught by this lesson yet',
    )
    expect(validateCourse(withTip({ ...goodTip, hi: 'देखें {word:Am}' }))).toContainEqual(
      'lesson basics tip: hi has a malformed {word:key} placeholder',
    )
    expect(validateCourse(withTip({ ...goodTip, en: ' ' }))).toContainEqual(
      'lesson basics tip: en is empty',
    )
    expect(
      validateCourse(withTip({ ...goodTip, en: 'x'.repeat(MAX_TIP_LENGTH + 1) })),
    ).toContainEqual(`lesson basics tip: en is longer than ${MAX_TIP_LENGTH} characters`)
  })
})

describe('tips in the sync payload', () => {
  it('stores the tip with Sindhi spellings resolved', () => {
    const lessons = toSyncPayload(withTip(goodTip)).lessons
    expect(lessons.find((l) => l.slug === 'basics')?.tip).toEqual({
      en: [
        { text: 'Verbs go last: ' },
        { sindhi: { arabic: 'مان', devanagari: 'मां', roman: 'mān' } },
        { text: ' ' },
        { sindhi: { arabic: 'آهيان', devanagari: 'आहियां', roman: 'āhiyān' } },
        { text: '.' },
      ],
      hi: [
        { text: 'क्रिया आख़िर में: ' },
        { sindhi: { arabic: 'آهيان', devanagari: 'आहियां', roman: 'āhiyān' } },
        { text: '।' },
      ],
    })
    expect(lessons.find((l) => l.slug === 'letters-1')?.tip).toBeNull()
  })

  it('throws on a key that does not exist', () => {
    expect(() => resolveTip('{word:nope}', indexCourse(tinyCourse()))).toThrow('word:nope')
  })
})

describe('tips in the review sheet', () => {
  it('adds a card with the examples in every script and the tip text', () => {
    const course = withTip(goodTip)
    basics(course).tip!.note = 'Is the word order right?'
    const section = reviewSections(course, []).find((s) => s.title.endsWith('Basics'))!
    expect(section.cards[0]).toMatchObject({
      ref: 'tip:basics',
      arabic: 'مان · آهيان',
      devanagari: 'मां · आहियां',
      meaning: 'Grammar tip: Verbs go last: mān āhiyān.',
      detail: 'क्रिया आख़िर में: āhiyān।',
      note: 'Is the word order right?',
    })
  })
})
