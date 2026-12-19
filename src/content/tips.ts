// Grammar tips: short notes shown at the start of a lesson. Authored as text with
// `{word:key}` / `{letter:key}` placeholders, resolved to the item's Sindhi spelling at sync
// so the learner sees it in their own script.
import { clean, type CourseIndex } from './model.ts'

export type TipPart = { text: string } | { ref: { kind: 'word' | 'letter'; key: string } }

/** Resolved form stored in `lessons.tip` and sent to the app. */
export type TipSegment =
  { text: string } | { sindhi: { arabic: string; devanagari: string; roman: string } }
export interface TipPayload {
  en: TipSegment[]
  hi: TipSegment[]
}

const PLACEHOLDER = /\{(word|letter):([a-z0-9]+(?:-[a-z0-9]+)*)\}/g
export const MAX_TIP_LENGTH = 320

/** Splits tip text into plain text and item references. Empty text parts are dropped. */
export function parseTipText(text: string): TipPart[] {
  const parts: TipPart[] = []
  let last = 0
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ ref: { kind: match[1] as 'word' | 'letter', key: match[2]! } })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** Braces left after removing valid placeholders: a typo such as `{word:Ma}` or `{wrd:ma}`. */
export function strayBraces(text: string): boolean {
  return /[{}]/.test(text.replace(PLACEHOLDER, ''))
}

/** Replaces each placeholder with the item's spelling. Throws on an unknown key. */
export function resolveTip(text: string, index: CourseIndex): TipSegment[] {
  return parseTipText(clean(text)).map((part) => {
    if ('text' in part) return part
    const { kind, key } = part.ref
    const item = kind === 'word' ? index.words.get(key) : index.letters.get(key)
    if (!item) throw new Error(`tip references unknown ${kind}:${key}`)
    return {
      sindhi: {
        arabic: clean(item.arabic),
        devanagari: clean(item.devanagari),
        roman: clean(item.roman),
      },
    }
  })
}
