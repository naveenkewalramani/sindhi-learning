/**
 * Course content as authored in course.ts. Synced to Postgres by `pnpm content:sync`.
 *
 * Keys are stable identifiers: fix a spelling by editing the text and keeping the
 * key, so the database row, its audio and learner progress stay attached.
 */
import type { Database } from '../lib/database.types.ts'

export type LessonKind = Database['public']['Enums']['lesson_kind']

interface Reviewable {
  /** Lowercase letters, digits and dashes. Never reuse a key for a different item. */
  key: string
  /** Set once the item passed our self-check (references for spelling, ear for meaning). */
  verified?: boolean
  /** Shown to reviewers: what the author is unsure about. */
  note?: string
}

export interface LetterSpec extends Reviewable {
  arabic: string
  devanagari: string
  /** The letter's sound, as a pronunciation hint. */
  roman: string
  /** The letter's name, e.g. "bhe". */
  name: string
}

export interface WordSpec extends Reviewable {
  arabic: string
  devanagari: string
  roman: string
  en: string
  hi: string
}

/**
 * A sentence is built from words, so its tiles always match its text exactly.
 * The text in each script is the words joined by spaces (plus "؟" / "?").
 */
export interface SentenceSpec extends Reviewable {
  /** Word keys in reading order. Inflected forms are separate words. */
  words: string[]
  question?: boolean
  en: string
  hi: string
}

export type ItemRef = `letter:${string}` | `word:${string}` | `sentence:${string}`

export interface LessonSpec {
  /** Stable: learner progress is tied to it. Rename the title, never the slug. */
  slug: string
  en: string
  hi: string
  kind: LessonKind
  /** Teaching order. Each letter and word is taught in exactly one lesson. */
  items: ItemRef[]
  /** Optional grammar tip, shown before the first item. */
  tip?: TipSpec
}

/**
 * A short grammar note in both support languages. `{word:key}` / `{letter:key}` placeholders
 * show that item in the learner's script; they must be taught in this lesson or earlier.
 */
export interface TipSpec {
  en: string
  hi: string
  /** Shown to reviewers: what the author is unsure about. */
  note?: string
}

export interface UnitSpec {
  slug: string
  en: string
  hi: string
  lessons: LessonSpec[]
}

export interface Course {
  /** In alphabet order. */
  letters: LetterSpec[]
  words: WordSpec[]
  sentences: SentenceSpec[]
  /** In course order. */
  units: UnitSpec[]
}

export interface Phrase {
  key: string
  arabic: string
  devanagari: string
  roman: string
  en: string
  hi: string
  note?: string
}
