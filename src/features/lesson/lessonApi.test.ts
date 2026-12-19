import { describe, expect, it } from 'vitest'
import { buildLessonPlan } from '../../engine'
import { parseLessonPayload, type LessonPayload } from './lessonApi'

const word = (id: number, arabic: string, meaning: string) => ({
  id,
  arabic,
  devanagari: `dev-${id}`,
  roman: `rom-${id}`,
  meaning_en: meaning,
  meaning_hi: `hi-${meaning}`,
  audio_path: id === 8 ? 'words/8.mp3' : null,
})

const payload: LessonPayload = {
  lesson: {
    id: 4,
    slug: 'how-are-you',
    title_en: 'How are you?',
    title_hi: 'आप कैसे हैं?',
    kind: 'sentences',
    unit_title_en: 'Greetings & family',
    unit_title_hi: 'अभिवादन और परिवार',
  },
  items: [
    { kind: 'word', id: 8 },
    { kind: 'word', id: 9 },
    { kind: 'sentence', id: 1 },
  ],
  letters: [{ id: 1, arabic: 'ا', devanagari: 'अ', roman: 'a', name: 'alif', audio_path: null }],
  words: [
    word(1, 'سلام', 'hello'),
    word(8, 'مان', 'I'),
    word(9, 'ٺيڪ', 'fine'),
    word(10, 'آهيان', 'am'),
  ],
  sentences: [
    {
      ...word(1, 'مان ٺيڪ آهيان', 'I am fine'),
      audio_path: null,
      token_word_ids: [8, 9, 10],
    },
  ],
}

describe('parseLessonPayload', () => {
  it('maps rows to engine items in teaching order', () => {
    const { meta, content } = parseLessonPayload(payload)
    expect(meta).toMatchObject({ id: 4, titleEn: 'How are you?', kind: 'sentences' })
    expect(content.items.map((i) => i.kind)).toEqual(['word', 'word', 'sentence'])
    expect(content.items[0]).toEqual({
      kind: 'word',
      word: {
        id: 8,
        arabic: 'مان',
        devanagari: 'dev-8',
        roman: 'rom-8',
        meaningEn: 'I',
        meaningHi: 'hi-I',
        audioPath: 'words/8.mp3',
      },
    })
    expect(content.items[2]).toMatchObject({
      kind: 'sentence',
      sentence: { tokenWordIds: [8, 9, 10] },
    })
  })

  it('exposes every word for tile lookup and the full reached pool for distractors', () => {
    const { content } = parseLessonPayload(payload)
    expect([...content.wordsById.keys()]).toEqual([1, 8, 9, 10])
    expect(content.distractorPool.words.map((w) => w.id)).toEqual([1, 8, 9, 10])
    expect(content.distractorPool.letters.map((l) => l.id)).toEqual([1])
  })

  it('produces content the exercise engine can plan from', () => {
    const plan = buildLessonPlan(parseLessonPayload(payload).content, { seed: 1 })
    expect(plan.at(-1)).toMatchObject({ type: 'exercise', exercise: { type: 'build-sentence' } })
  })

  it('fails loudly when an item is missing from the payload', () => {
    const broken = { ...payload, items: [...payload.items, { kind: 'word' as const, id: 99 }] }
    expect(() => parseLessonPayload(broken)).toThrow('word 99 missing')
  })
})

describe('grammar tips in the lesson payload', () => {
  const tip = {
    en: [
      { text: 'Verbs go last: ' },
      { sindhi: { arabic: 'آهي', devanagari: 'आहे', roman: 'āhe' } },
    ],
    hi: [{ text: 'क्रिया आख़िर में' }],
  }
  const withTip = (t: unknown): LessonPayload =>
    ({ ...payload, lesson: { ...payload.lesson, tip: t } }) as LessonPayload

  it('passes a well-formed tip to the lesson', () => {
    expect(parseLessonPayload(withTip(tip)).content.tip).toEqual(tip)
  })

  it('treats a missing or null tip as no tip (older servers send none)', () => {
    expect(parseLessonPayload(payload).content.tip).toBeNull()
    expect(parseLessonPayload(withTip(null)).content.tip).toBeNull()
  })

  it('drops malformed segments, and the tip if a language ends up empty', () => {
    const messy = { en: [...tip.en, { sindhi: { arabic: 'x' } }, 42], hi: tip.hi }
    expect(parseLessonPayload(withTip(messy)).content.tip).toEqual(tip)
    expect(parseLessonPayload(withTip({ en: tip.en, hi: [{ bogus: 1 }] })).content.tip).toBeNull()
    expect(parseLessonPayload(withTip({ en: 'text', hi: [] })).content.tip).toBeNull()
  })
})
