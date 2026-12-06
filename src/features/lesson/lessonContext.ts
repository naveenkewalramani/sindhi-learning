import { createContext, useContext } from 'react'
import type { LessonContent, Letter, Sentence, Word } from '../../engine'
import type { Script, SupportLang } from '../../lib/sindhi'
import type { LessonCopy } from './copy'

/** Id → item lookups for everything a lesson's exercises can reference. */
export interface Lookup {
  letter(id: number): Letter
  word(id: number): Word
  sentence(id: number): Sentence
}

export function createLookup(content: LessonContent): Lookup {
  const letters = new Map<number, Letter>()
  const words = new Map<number, Word>(content.wordsById)
  const sentences = new Map<number, Sentence>()
  for (const l of content.distractorPool.letters) letters.set(l.id, l)
  for (const w of content.distractorPool.words) words.set(w.id, w)
  for (const item of content.items) {
    if (item.kind === 'letter') letters.set(item.letter.id, item.letter)
    if (item.kind === 'word') words.set(item.word.id, item.word)
    if (item.kind === 'sentence') sentences.set(item.sentence.id, item.sentence)
  }
  const get = <T>(map: Map<number, T>, kind: string, id: number): T => {
    const value = map.get(id)
    if (!value) throw new Error(`Lesson references unknown ${kind} ${id}`)
    return value
  }
  return {
    letter: (id) => get(letters, 'letter', id),
    word: (id) => get(words, 'word', id),
    sentence: (id) => get(sentences, 'sentence', id),
  }
}

/** Display settings + helpers shared by every step of a lesson. */
export interface LessonView {
  script: Script
  showRoman: boolean
  /** Hide romanization in exercises behind a "show hint" button (heritage track). */
  hintsOnRequest: boolean
  lang: SupportLang
  copy: LessonCopy
  lookup: Lookup
  play: (audioPath: string | null) => void
}

export const LessonViewContext = createContext<LessonView | null>(null)

export function useLessonView(): LessonView {
  const view = useContext(LessonViewContext)
  if (!view) throw new Error('useLessonView must be used inside a lesson')
  return view
}

export function meaning(item: Word | Sentence, lang: SupportLang): string {
  return lang === 'hi' ? item.meaningHi : item.meaningEn
}
