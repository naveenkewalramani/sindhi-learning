import { describe, expect, it } from 'vitest'
import { tinyCourse } from './fixtures'
import { toSyncPayload } from './payload'

describe('toSyncPayload', () => {
  const payload = toSyncPayload(tinyCourse())

  it('numbers letters, units and lessons in authored order', () => {
    expect(payload.letters.map((l) => [l.key, l.sort_order]).slice(0, 2)).toEqual([
      ['alif', 1],
      ['be', 2],
    ])
    expect(payload.lessons.map((l) => [l.slug, l.unit_slug, l.sort_order])).toEqual([
      ['letters-1', 'alphabet', 1],
      ['letters-2', 'alphabet', 2],
      ['basics', 'words', 1],
    ])
  })

  it('derives sentence text from its words, so tiles always match', () => {
    const q = payload.sentences.find((s) => s.key === 'this-q')
    expect(q).toMatchObject({ arabic: 'هي بابا؟', devanagari: 'ही बाबा?', roman: 'hī bābā?' })
    expect(payload.tokens.filter((t) => t.sentence_key === 'this-q')).toEqual([
      { sentence_key: 'this-q', position: 0, word_key: 'this' },
      { sentence_key: 'this-q', position: 1, word_key: 'father' },
    ])
  })

  it('sets exactly one item column per lesson item', () => {
    const basics = payload.items.filter((i) => i.lesson_slug === 'basics')
    expect(basics[0]).toEqual({
      lesson_slug: 'basics',
      sort_order: 1,
      letter_key: null,
      word_key: 'father',
      sentence_key: null,
    })
    expect(basics.at(-1)?.sentence_key).toBe('this-q')
  })

  it('stores normalised text and treats a missing verified flag as false', () => {
    const course = tinyCourse()
    course.letters[0]!.devanagari = 'ज़' // ज + nukta
    course.letters[1]!.verified = true
    const [first, second] = toSyncPayload(course).letters
    expect(first?.devanagari).toBe('ज़'.normalize('NFC'))
    expect([first?.verified, second?.verified]).toEqual([false, true])
  })
})
