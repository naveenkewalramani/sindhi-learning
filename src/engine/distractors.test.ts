import { describe, expect, it } from 'vitest'
import { pickDistractors, wordKeys } from './distractors'
import { words } from './fixtures'
import { createRng, shuffle } from './rng'
import type { Word } from './types'

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('shuffle returns a permutation without mutating input', () => {
    const input = [1, 2, 3, 4, 5]
    const out = shuffle(input, createRng(7))
    expect([...out].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5])
  })
})

describe('pickDistractors', () => {
  const target = words[0] as Word

  it('never includes the target and respects count', () => {
    const picked = pickDistractors([target], words, 3, wordKeys, createRng(1))
    expect(picked).toHaveLength(3)
    expect(picked.map((p) => p.id)).not.toContain(target.id)
  })

  it('rejects candidates that would look identical in any script or language', () => {
    // Same Hindi meaning as the target: indistinguishable when support language is Hindi.
    const lookalike: Word = {
      ...target,
      id: 99,
      arabic: 'x',
      devanagari: 'x',
      roman: 'x',
      meaningEn: 'hi there',
    }
    const picked = pickDistractors([target], [lookalike], 3, wordKeys, createRng(1))
    expect(picked).toEqual([])
  })

  it('does not treat the same text in different fields as a collision', () => {
    // Candidate's Devanagari spelling equals the target's Hindi meaning — different
    // fields, never shown side by side in the same role, so it is still a valid option.
    const t: Word = {
      id: 1,
      arabic: 'ا',
      devanagari: 'अ',
      roman: 'a',
      meaningEn: 'one',
      meaningHi: 'ठीक',
      audioPath: null,
    }
    const c: Word = {
      id: 2,
      arabic: 'ب',
      devanagari: 'ठीक',
      roman: 'b',
      meaningEn: 'two',
      meaningHi: 'दो',
      audioPath: null,
    }
    expect(pickDistractors([t], [c], 1, wordKeys, createRng(1))).toEqual([c])
  })

  it('returns fewer than requested when the pool is small', () => {
    const picked = pickDistractors([target], words.slice(0, 2), 3, wordKeys, createRng(1))
    expect(picked).toHaveLength(1)
  })
})
