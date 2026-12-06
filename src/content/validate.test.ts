import { describe, expect, it } from 'vitest'
import { tinyCourse } from './fixtures'
import type { Course } from './types'
import { validateCourse } from './validate'

/** Problems after applying one change to the valid tiny course. */
function problemsAfter(change: (c: Course) => void): string[] {
  const course = tinyCourse()
  change(course)
  return validateCourse(course)
}

const lesson = (c: Course, slug: string) => {
  const found = c.units.flatMap((u) => u.lessons).find((l) => l.slug === slug)
  if (!found) throw new Error(slug)
  return found
}

describe('validateCourse', () => {
  it('accepts a valid course', () => {
    expect(validateCourse(tinyCourse())).toEqual([])
  })

  it('rejects malformed and duplicate keys', () => {
    expect(problemsAfter((c) => (c.words[0]!.key = 'Father'))).toContainEqual(
      expect.stringContaining('word key "Father"'),
    )
    expect(problemsAfter((c) => (c.words[1]!.key = 'father'))).toContainEqual(
      'word key "father" is used twice',
    )
  })

  it('rejects text in the wrong script or with stray spaces', () => {
    expect(problemsAfter((c) => (c.words[0]!.devanagari = 'baba'))).toContainEqual(
      expect.stringContaining('devanagari "baba" has characters from the wrong script'),
    )
    expect(problemsAfter((c) => (c.words[0]!.arabic = 'बाबा'))).toContainEqual(
      expect.stringContaining('wrong script'),
    )
    expect(problemsAfter((c) => (c.words[0]!.roman = 'bābā '))).toContainEqual(
      'word:father: roman has stray spaces',
    )
  })

  it('requires distinct meanings so "pick the Sindhi" has one answer', () => {
    expect(problemsAfter((c) => (c.words[1]!.en = 'Father'))).toContainEqual(
      expect.stringContaining('word meaning (en) "Father" appears twice'),
    )
  })

  it('treats differently encoded but identical text as the same', () => {
    // ज़ as one code point vs ज + nukta
    expect(
      problemsAfter((c) => {
        c.letters[0]!.arabic = 'ز'
        c.letters[0]!.devanagari = 'ज़'
        c.letters[1]!.arabic = 'ز'
      }),
    ).toContainEqual(expect.stringContaining('letter arabic "ز" appears twice'))
  })

  it('only lets a lesson teach its own kind of item', () => {
    expect(problemsAfter((c) => lesson(c, 'letters-1').items.push('word:father'))).toContainEqual(
      'lesson letters-1: a alphabet lesson cannot teach word:father',
    )
  })

  it('teaches each item exactly once', () => {
    expect(problemsAfter((c) => lesson(c, 'letters-2').items.push('letter:alif'))).toContainEqual(
      'lesson letters-2: letter:alif is already taught in letters-1',
    )
    expect(
      problemsAfter((c) => {
        lesson(c, 'letters-2').items = ['letter:he', 'letter:ye', 'letter:alif']
      }),
    ).toContainEqual('letter:hamzo is never taught')
  })

  it('only uses letters taught in earlier lessons (vowel marks and آ ئ do not count)', () => {
    expect(
      problemsAfter((c) => {
        lesson(c, 'letters-2').items = ['letter:he', 'letter:alif', 'letter:hamzo']
        lesson(c, 'letters-1').items = ['letter:ye', 'letter:be', 'letter:meem', 'letter:noon']
        c.words.push({ key: 'x', arabic: 'تي', devanagari: 'ती', roman: 'tī', en: 'x', hi: 'x' })
        lesson(c, 'basics').items.unshift('word:x')
      }),
    ).toContainEqual('lesson basics: word:x uses letters not taught yet: ت')
  })

  it('only builds sentences from words already taught', () => {
    expect(
      problemsAfter((c) => {
        lesson(c, 'basics').items = [
          'word:father',
          'word:i',
          'sentence:i-am',
          'word:am',
          'word:this',
          'sentence:this-q',
        ]
      }),
    ).toContainEqual('lesson basics: sentence:i-am uses words not taught yet: am')
  })

  it('rejects sentences with unknown words and sentence lessons without sentences', () => {
    expect(problemsAfter((c) => c.sentences[0]!.words.push('nope'))).toContainEqual(
      'sentence:i-am: unknown word "nope"',
    )
    expect(
      problemsAfter((c) => {
        lesson(c, 'basics').items = ['word:father', 'word:i', 'word:am', 'word:this']
        c.sentences = []
      }),
    ).toContainEqual('lesson basics: has no sentence')
  })

  it('keeps lessons between 3 and 8 items', () => {
    expect(
      problemsAfter((c) => {
        lesson(c, 'letters-2').items = ['letter:he', 'letter:ye']
        lesson(c, 'letters-1').items.push('letter:hamzo')
      }),
    ).toContainEqual('lesson letters-2: has 2 items, keep between 3 and 8')
  })
})
