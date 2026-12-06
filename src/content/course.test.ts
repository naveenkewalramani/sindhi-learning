import { describe, expect, it } from 'vitest'
import { course } from './course'
import { baseLetters } from './model'
import { validateCourse } from './validate'

describe('the v1 course', () => {
  it('is valid', () => {
    expect(validateCourse(course)).toEqual([])
  })

  it('teaches the whole alphabet, including the four implosives', () => {
    const letters = course.letters.map((l) => l.arabic)
    for (const implosive of ['ٻ', 'ڄ', 'ڏ', 'ڳ']) expect(letters).toContain(implosive)
    expect(course.units[0]?.lessons.every((l) => l.kind === 'alphabet')).toBe(true)
  })

  it('keeps the lesson slugs learners already have progress on', () => {
    const slugs = course.units.flatMap((u) => u.lessons.map((l) => l.slug))
    for (const slug of ['letters-a-th', 'greetings', 'family', 'how-are-you'])
      expect(slugs).toContain(slug)
  })
})

describe('baseLetters', () => {
  it('ignores vowel marks and splits precomposed hamza forms', () => {
    expect(baseLetters('ڀاءُ')).toEqual(['ڀ', 'ا', 'ء'])
    expect(baseLetters('آهيان')).toEqual(['ا', 'ه', 'ي', 'ا', 'ن'])
    expect(baseLetters('ڪيئن')).toEqual(['ڪ', 'ي', 'ي', 'ء', 'ن'])
    expect(baseLetters('خدا حافظ؟')).toEqual(['خ', 'د', 'ا', 'ح', 'ا', 'ف', 'ظ'])
  })
})
