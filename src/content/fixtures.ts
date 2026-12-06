import type { Course } from './types.ts'

/** A tiny valid course; tests break one rule at a time. */
export function tinyCourse(): Course {
  return {
    letters: [
      { key: 'alif', arabic: 'ا', devanagari: 'अ', roman: 'a', name: 'alif' },
      { key: 'be', arabic: 'ب', devanagari: 'ब', roman: 'b', name: 'be' },
      { key: 'meem', arabic: 'م', devanagari: 'म', roman: 'm', name: 'mīm' },
      { key: 'noon', arabic: 'ن', devanagari: 'न', roman: 'n', name: 'nūn' },
      { key: 'he', arabic: 'ه', devanagari: 'ह', roman: 'h', name: 'he' },
      { key: 'ye', arabic: 'ي', devanagari: 'य', roman: 'y', name: 'ye' },
      { key: 'hamzo', arabic: 'ء', devanagari: 'ॽ', roman: 'ʾ', name: 'hamzo' },
    ],
    words: [
      {
        key: 'father',
        arabic: 'بابا',
        devanagari: 'बाबा',
        roman: 'bābā',
        en: 'father',
        hi: 'पिता',
      },
      { key: 'i', arabic: 'مان', devanagari: 'मां', roman: 'mān', en: 'I', hi: 'मैं' },
      { key: 'am', arabic: 'آهيان', devanagari: 'आहियां', roman: 'āhiyān', en: 'am', hi: 'हूँ' },
      { key: 'this', arabic: 'هي', devanagari: 'ही', roman: 'hī', en: 'this', hi: 'यह' },
    ],
    sentences: [
      { key: 'i-am', words: ['i', 'am'], en: 'I am', hi: 'मैं हूँ' },
      {
        key: 'this-q',
        words: ['this', 'father'],
        question: true,
        en: 'This father?',
        hi: 'यह पिता?',
      },
    ],
    units: [
      {
        slug: 'alphabet',
        en: 'Alphabet',
        hi: 'वर्णमाला',
        lessons: [
          {
            slug: 'letters-1',
            en: 'Letters 1',
            hi: 'अक्षर 1',
            kind: 'alphabet',
            items: ['letter:alif', 'letter:be', 'letter:meem', 'letter:noon'],
          },
          {
            slug: 'letters-2',
            en: 'Letters 2',
            hi: 'अक्षर 2',
            kind: 'alphabet',
            items: ['letter:he', 'letter:ye', 'letter:hamzo'],
          },
        ],
      },
      {
        slug: 'words',
        en: 'Words',
        hi: 'शब्द',
        lessons: [
          {
            slug: 'basics',
            en: 'Basics',
            hi: 'मूल बातें',
            kind: 'sentences',
            items: [
              'word:father',
              'word:i',
              'word:am',
              'word:this',
              'sentence:i-am',
              'sentence:this-q',
            ],
          },
        ],
      },
    ],
  }
}
