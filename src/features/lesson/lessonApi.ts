import type { SupabaseClient } from '@supabase/supabase-js'
import {
  MAX_REVIEW_ITEMS,
  type LessonContent,
  type LessonItem,
  type Letter,
  type Sentence,
  type Tip,
  type Word,
} from '../../engine'
import type { Database } from '../../lib/database.types'

type LessonKind = Database['public']['Enums']['lesson_kind']

export interface LessonSummary {
  id: number
  slug: string
  titleEn: string
  titleHi: string
  kind: LessonKind
}

export interface UnitSummary {
  id: number
  slug: string
  titleEn: string
  titleHi: string
  lessons: LessonSummary[]
}

export interface LessonMeta extends LessonSummary {
  unitTitleEn: string
  unitTitleHi: string
}

export interface LoadedLesson {
  meta: LessonMeta
  content: LessonContent
}

export class LessonNotFoundError extends Error {
  constructor(lessonId: number) {
    super(`Lesson ${lessonId} not found`)
    this.name = 'LessonNotFoundError'
  }
}

export function createLessonApi(client: SupabaseClient<Database>) {
  return {
    /** Units with their lessons, both in course order. */
    async getCourse(): Promise<UnitSummary[]> {
      const { data, error } = await client
        .from('units')
        .select(
          'id, slug, title_en, title_hi, sort_order, lessons(id, slug, title_en, title_hi, kind, sort_order)',
        )
        .order('sort_order')
        .order('sort_order', { referencedTable: 'lessons' })
      if (error) throw error
      return data.map((u) => ({
        id: u.id,
        slug: u.slug,
        titleEn: u.title_en,
        titleHi: u.title_hi,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          slug: l.slug,
          titleEn: l.title_en,
          titleHi: l.title_hi,
          kind: l.kind,
        })),
      }))
    },

    /** One round trip: items + distractor pool (see get_lesson migration). */
    async getLesson(lessonId: number): Promise<LoadedLesson> {
      const { data, error } = await client.rpc('get_lesson', { p_lesson_id: lessonId })
      if (error) throw error
      if (data === null) throw new LessonNotFoundError(lessonId)
      return parseLessonPayload(data as unknown as LessonPayload)
    },

    /** Due review items, in lesson-player shape (see get_review migration). */
    async getReview(timeZone: string, limit = MAX_REVIEW_ITEMS): Promise<LessonContent> {
      const { data, error } = await client.rpc('get_review', { p_tz: timeZone, p_limit: limit })
      if (error) throw error
      return parseContent(data as unknown as ContentPayload, 'Review')
    },

    /** Public URL for a clip in the `audio` bucket (paths are stored, not URLs). */
    audioUrl(path: string): string {
      return client.storage.from('audio').getPublicUrl(path).data.publicUrl
    },
  }
}

export type LessonApi = ReturnType<typeof createLessonApi>

// ---------------------------------------------------------------------------
// RPC payload → engine types
// ---------------------------------------------------------------------------

interface LetterRow {
  id: number
  arabic: string
  devanagari: string
  roman: string
  name: string
  audio_path: string | null
}

interface WordRow {
  id: number
  arabic: string
  devanagari: string
  roman: string
  meaning_en: string
  meaning_hi: string
  audio_path: string | null
}

interface SentenceRow extends WordRow {
  token_word_ids: number[]
}

/** What get_lesson and get_review share: items plus the content they reference. */
export interface ContentPayload {
  items: { kind: 'letter' | 'word' | 'sentence'; id: number }[]
  letters: LetterRow[]
  words: WordRow[]
  sentences: SentenceRow[]
}

export interface LessonPayload extends ContentPayload {
  lesson: {
    id: number
    slug: string
    title_en: string
    title_hi: string
    kind: LessonKind
    unit_title_en: string
    unit_title_hi: string
    /** Null for lessons without a grammar tip (and from servers before the tip migration). */
    tip?: Tip | null
  }
}

const toLetter = (r: LetterRow): Letter => ({
  id: r.id,
  arabic: r.arabic,
  devanagari: r.devanagari,
  roman: r.roman,
  name: r.name,
  audioPath: r.audio_path,
})

const toWord = (r: WordRow): Word => ({
  id: r.id,
  arabic: r.arabic,
  devanagari: r.devanagari,
  roman: r.roman,
  meaningEn: r.meaning_en,
  meaningHi: r.meaning_hi,
  audioPath: r.audio_path,
})

const toSentence = (r: SentenceRow): Sentence => ({ ...toWord(r), tokenWordIds: r.token_word_ids })

/** Pure mapper; throws if an item references content missing from the payload. */
export function parseLessonPayload(payload: LessonPayload): LoadedLesson {
  const { lesson } = payload
  return {
    meta: {
      id: lesson.id,
      slug: lesson.slug,
      titleEn: lesson.title_en,
      titleHi: lesson.title_hi,
      kind: lesson.kind,
      unitTitleEn: lesson.unit_title_en,
      unitTitleHi: lesson.unit_title_hi,
    },
    content: { ...parseContent(payload, `Lesson ${lesson.id}`), tip: parseTip(lesson.tip) },
  }
}

/** Keeps only well-formed segments, so a bad tip never breaks the lesson. */
function parseTip(tip: Tip | null | undefined): Tip | null {
  if (!tip || !Array.isArray(tip.en) || !Array.isArray(tip.hi)) return null
  const valid = (s: unknown): s is Tip['en'][number] => {
    if (typeof s !== 'object' || s === null) return false
    if ('text' in s) return typeof s.text === 'string'
    if (!('sindhi' in s) || typeof s.sindhi !== 'object' || s.sindhi === null) return false
    const t = s.sindhi as Record<string, unknown>
    return [t.arabic, t.devanagari, t.roman].every((v) => typeof v === 'string')
  }
  const en = tip.en.filter(valid)
  const hi = tip.hi.filter(valid)
  return en.length > 0 && hi.length > 0 ? { en, hi } : null
}

export function parseContent(payload: ContentPayload, label: string): LessonContent {
  const letters = new Map(payload.letters.map((r) => [r.id, toLetter(r)]))
  const words = new Map(payload.words.map((r) => [r.id, toWord(r)]))
  const sentences = new Map(payload.sentences.map((r) => [r.id, toSentence(r)]))

  const items: LessonItem[] = payload.items.map(({ kind, id }) => {
    const missing = () => new Error(`${label}: ${kind} ${id} missing from payload`)
    switch (kind) {
      case 'letter': {
        const letter = letters.get(id)
        if (!letter) throw missing()
        return { kind, letter }
      }
      case 'word': {
        const word = words.get(id)
        if (!word) throw missing()
        return { kind, word }
      }
      case 'sentence': {
        const sentence = sentences.get(id)
        if (!sentence) throw missing()
        return { kind, sentence }
      }
    }
  })

  return {
    items,
    // The whole reached-so-far pool; the engine de-duplicates against items.
    distractorPool: { letters: [...letters.values()], words: [...words.values()] },
    wordsById: words,
  }
}
