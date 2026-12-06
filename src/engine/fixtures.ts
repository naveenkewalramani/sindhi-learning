// Test fixtures: a small slice of the course (see src/content/course.ts).
import type { LessonContent, Letter, Sentence, Word } from './types'

export const letters: Letter[] = [
  { id: 1, arabic: 'ا', devanagari: 'अ', roman: 'a', name: 'alif', audioPath: null },
  { id: 2, arabic: 'ب', devanagari: 'ब', roman: 'b', name: 'be', audioPath: null },
  { id: 3, arabic: 'ٻ', devanagari: 'ॿ', roman: 'bb', name: 'bbe', audioPath: null },
  { id: 4, arabic: 'ڀ', devanagari: 'भ', roman: 'bh', name: 'bhe', audioPath: null },
  { id: 5, arabic: 'ت', devanagari: 'त', roman: 't', name: 'te', audioPath: null },
  { id: 6, arabic: 'ٿ', devanagari: 'थ', roman: 'th', name: 'the', audioPath: null },
]

const w = (
  id: number,
  arabic: string,
  devanagari: string,
  roman: string,
  meaningEn: string,
  meaningHi: string,
  audioPath: string | null = null,
): Word => ({ id, arabic, devanagari, roman, meaningEn, meaningHi, audioPath })

export const words: Word[] = [
  w(1, 'سلام', 'सलाम', 'salām', 'hello', 'नमस्ते', 'words/1.mp3'),
  w(2, 'ها', 'हा', 'hā', 'yes', 'हाँ', 'words/2.mp3'),
  w(3, 'نه', 'न', 'na', 'no', 'नहीं'),
  w(4, 'مهرباني', 'महरबानी', 'meharbānī', 'thank you', 'धन्यवाद'),
  w(5, 'بابا', 'बाबा', 'bābā', 'father', 'पिता'),
  w(6, 'امان', 'अमां', 'amān', 'mother', 'माँ'),
  w(7, 'ڀاءُ', 'भाउ', 'bhāu', 'brother', 'भाई'),
  w(8, 'مان', 'मां', 'mān', 'I', 'मैं'),
  w(9, 'ٺيڪ', 'ठीक', 'ṭhīk', 'fine', 'ठीक'),
  w(10, 'آهيان', 'आहियां', 'āhiyān', 'am', 'हूँ'),
]

export const iAmFine: Sentence = {
  id: 1,
  arabic: 'مان ٺيڪ آهيان',
  devanagari: 'मां ठीक आहियां',
  roman: 'mān ṭhīk āhiyān',
  meaningEn: 'I am fine',
  meaningHi: 'मैं ठीक हूँ',
  audioPath: null,
  tokenWordIds: [8, 9, 10],
}

export const wordsById = new Map(words.map((x) => [x.id, x]))
const word = (id: number): Word => wordsById.get(id) as Word

export const alphabetLesson: LessonContent = {
  items: letters.map((letter) => ({ kind: 'letter', letter })),
  distractorPool: { letters: [], words: [] },
  wordsById,
}

export const greetingsLesson: LessonContent = {
  items: [1, 2, 3, 4].map((id) => ({ kind: 'word', word: word(id) })),
  distractorPool: { letters: [], words: words.slice(4) },
  wordsById,
}

export const sentenceLesson: LessonContent = {
  items: [
    ...[8, 9, 10].map((id) => ({ kind: 'word' as const, word: word(id) })),
    { kind: 'sentence', sentence: iAmFine },
  ],
  distractorPool: { letters: [], words: words.slice(0, 7) },
  wordsById,
}
