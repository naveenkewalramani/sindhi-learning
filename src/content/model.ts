import type { Course, ItemRef, LetterSpec, SentenceSpec, WordSpec } from './types.ts'

/** NFC + trimmed, so equal-looking text compares equal (e.g. ज़ typed two ways). */
export const clean = (s: string): string => s.normalize('NFC').trim()

export interface SentenceText {
  arabic: string
  devanagari: string
  roman: string
}

export interface CourseIndex {
  letters: Map<string, LetterSpec>
  words: Map<string, WordSpec>
  sentences: Map<string, SentenceSpec>
}

export function indexCourse(course: Course): CourseIndex {
  return {
    letters: new Map(course.letters.map((l) => [l.key, l])),
    words: new Map(course.words.map((w) => [w.key, w])),
    sentences: new Map(course.sentences.map((s) => [s.key, s])),
  }
}

/** Joins the sentence's words; returns null if a word key is unknown. */
export function sentenceText(
  sentence: SentenceSpec,
  words: ReadonlyMap<string, WordSpec>,
): SentenceText | null {
  const parts = sentence.words.map((k) => words.get(k))
  if (parts.some((w) => !w)) return null
  const list = parts as WordSpec[]
  const join = (pick: (w: WordSpec) => string, mark: string) =>
    list.map((w) => clean(pick(w))).join(' ') + (sentence.question ? mark : '')
  return {
    arabic: join((w) => w.arabic, '؟'),
    devanagari: join((w) => w.devanagari, '?'),
    roman: join((w) => w.roman, '?'),
  }
}

export function parseRef(ref: ItemRef): { kind: 'letter' | 'word' | 'sentence'; key: string } {
  const at = ref.indexOf(':')
  return { kind: ref.slice(0, at) as 'letter' | 'word' | 'sentence', key: ref.slice(at + 1) }
}

/** Every lesson in course order, with its unit. */
export function lessonsInOrder(course: Course) {
  return course.units.flatMap((unit) => unit.lessons.map((lesson) => ({ unit, lesson })))
}

// ---------------------------------------------------------------------------
// Which letters a piece of Arabic-script text uses
// ---------------------------------------------------------------------------

/** Vowel marks and other combining signs: not letters, never taught separately. */
const COMBINING = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g

/** Precomposed forms written with a letter that is taught on its own. */
const DECOMPOSE: Record<string, string> = {
  آ: 'ا', // alif madda  آ → ا
  أ: 'ا', // alif hamza  أ → ا
  إ: 'ا', // alif hamza below  إ → ا
  ئ: 'يء', // yeh hamza  ئ → ي + ء
  ؤ: 'وء', // waw hamza  ؤ → و + ء
}

/** The base letters in `text`, ignoring vowel marks, spaces and punctuation. */
export function baseLetters(text: string): string[] {
  const out: string[] = []
  for (const ch of clean(text).replace(COMBINING, '')) {
    const parts = DECOMPOSE[ch] ?? ch
    for (const p of parts) if (/\p{L}/u.test(p)) out.push(p)
  }
  return out
}
