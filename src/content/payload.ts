import { clean, indexCourse, lessonsInOrder, parseRef, sentenceText } from './model.ts'
import { resolveTip } from './tips.ts'
import type { Course } from './types.ts'

/**
 * The JSON document supabase/content/sync.sql reads. Column names match the
 * database; all text is NFC-normalised so equal-looking text is stored once.
 * Call only on a course that passed validateCourse.
 */
export function toSyncPayload(course: Course) {
  const index = indexCourse(course)
  const verified = (v?: boolean) => v === true

  return {
    letters: course.letters.map((l, i) => ({
      key: l.key,
      arabic: clean(l.arabic),
      devanagari: clean(l.devanagari),
      roman: clean(l.roman),
      name: clean(l.name),
      sort_order: i + 1,
      verified: verified(l.verified),
    })),
    words: course.words.map((w) => ({
      key: w.key,
      arabic: clean(w.arabic),
      devanagari: clean(w.devanagari),
      roman: clean(w.roman),
      meaning_en: clean(w.en),
      meaning_hi: clean(w.hi),
      verified: verified(w.verified),
    })),
    sentences: course.sentences.map((s) => {
      const text = sentenceText(s, index.words)
      if (!text) throw new Error(`sentence:${s.key} references an unknown word`)
      return {
        key: s.key,
        ...text,
        meaning_en: clean(s.en),
        meaning_hi: clean(s.hi),
        verified: verified(s.verified),
      }
    }),
    tokens: course.sentences.flatMap((s) =>
      s.words.map((word_key, position) => ({ sentence_key: s.key, position, word_key })),
    ),
    units: course.units.map((u, i) => ({
      slug: u.slug,
      title_en: clean(u.en),
      title_hi: clean(u.hi),
      sort_order: i + 1,
    })),
    lessons: course.units.flatMap((u) =>
      u.lessons.map((l, i) => ({
        slug: l.slug,
        unit_slug: u.slug,
        title_en: clean(l.en),
        title_hi: clean(l.hi),
        kind: l.kind,
        sort_order: i + 1,
        tip: l.tip ? { en: resolveTip(l.tip.en, index), hi: resolveTip(l.tip.hi, index) } : null,
      })),
    ),
    items: lessonsInOrder(course).flatMap(({ lesson }) =>
      lesson.items.map((ref, i) => {
        const { kind, key } = parseRef(ref)
        return {
          lesson_slug: lesson.slug,
          sort_order: i + 1,
          letter_key: kind === 'letter' ? key : null,
          word_key: kind === 'word' ? key : null,
          sentence_key: kind === 'sentence' ? key : null,
        }
      }),
    ),
  }
}

export type SyncPayload = ReturnType<typeof toSyncPayload>
