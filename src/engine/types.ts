/**
 * Exercise engine types. The engine is pure: no React, no Supabase.
 * Exercises reference items by id; the UI decides which script and
 * support language to render, so switching script mid-lesson is free.
 */

export interface Letter {
  id: number
  arabic: string
  devanagari: string
  roman: string
  name: string
  audioPath: string | null
}

export interface Word {
  id: number
  arabic: string
  devanagari: string
  roman: string
  meaningEn: string
  meaningHi: string
  audioPath: string | null
}

export interface Sentence {
  id: number
  arabic: string
  devanagari: string
  roman: string
  meaningEn: string
  meaningHi: string
  audioPath: string | null
  /** Word ids in reading order. */
  tokenWordIds: number[]
}

export type LessonItem =
  | { kind: 'letter'; letter: Letter }
  | { kind: 'word'; word: Word }
  | { kind: 'sentence'; sentence: Sentence }

/** Plain text, or a Sindhi example the UI shows in the learner's script. */
export type TipSegment =
  { text: string } | { sindhi: { arabic: string; devanagari: string; roman: string } }

/** A short grammar note in both support languages. */
export interface Tip {
  en: TipSegment[]
  hi: TipSegment[]
}

export interface LessonContent {
  /** Grammar tip shown before the first item, if the lesson has one. */
  tip?: Tip | null
  /** Items taught in this lesson, in teaching order. */
  items: LessonItem[]
  /** Extra items used only as wrong-answer options (e.g. from earlier lessons). */
  distractorPool: { letters: Letter[]; words: Word[] }
  /** Lookup for every word a sentence references. */
  wordsById: ReadonlyMap<number, Word>
}

export type ItemRef =
  { kind: 'letter'; id: number } | { kind: 'word'; id: number } | { kind: 'sentence'; id: number }

export type ChoiceExerciseType =
  /** See a letter, pick its sound (options rendered as romanization). */
  | 'letter-to-sound'
  /** Hear/see a sound, pick the letter. */
  | 'sound-to-letter'
  /** See a Sindhi word, pick its meaning. */
  | 'word-to-meaning'
  /** See a meaning, pick the Sindhi word. */
  | 'meaning-to-word'
  /** Hear a word (audio required), pick the Sindhi word. */
  | 'listen-pick'

export interface ChoiceExercise {
  id: string
  type: ChoiceExerciseType
  itemKind: 'letter' | 'word'
  promptId: number
  optionIds: number[]
  answerId: number
}

export interface Tile {
  /** Unique per tile, so a sentence can repeat a word. */
  key: string
  wordId: number
}

export interface BuildSentenceExercise {
  id: string
  type: 'build-sentence'
  sentenceId: number
  tiles: Tile[]
  answerWordIds: number[]
}

export type Exercise = ChoiceExercise | BuildSentenceExercise

export type Step =
  | { type: 'tip'; tip: Tip }
  | { type: 'teach'; item: ItemRef }
  | { type: 'exercise'; exercise: Exercise }

export type Response = { type: 'choice'; optionId: number } | { type: 'build'; wordIds: number[] }
