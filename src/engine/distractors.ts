import { shuffle, type Rng } from './rng'
import type { Letter, Word } from './types'

/**
 * Picks up to `count` wrong-answer candidates that cannot be confused with
 * anything in `exclude` (the correct answer, or a sentence's own words).
 *
 * `displayKeys` returns every string an item could be rendered as. A candidate
 * is rejected if any key collides with an excluded or already-picked item —
 * otherwise two options could look identical once the learner switches script
 * or support language.
 */
export function pickDistractors<T extends { id: number }>(
  exclude: readonly T[],
  candidates: readonly T[],
  count: number,
  displayKeys: (item: T) => string[],
  rng: Rng,
): T[] {
  const taken = new Set(exclude.flatMap(displayKeys).map(normalize))
  const seenIds = new Set(exclude.map((e) => e.id))
  const picked: T[] = []

  for (const candidate of shuffle(candidates, rng)) {
    if (picked.length === count) break
    if (seenIds.has(candidate.id)) continue
    const keys = displayKeys(candidate).map(normalize)
    if (keys.some((k) => taken.has(k))) continue
    keys.forEach((k) => taken.add(k))
    seenIds.add(candidate.id)
    picked.push(candidate)
  }
  return picked
}

/**
 * Keys are prefixed by field so the Devanagari spelling "ठीक" and the Hindi
 * meaning "ठीक" (different fields, different words) do not falsely collide.
 */
export const letterKeys = (l: Letter): string[] => [
  `ar:${l.arabic}`,
  `de:${l.devanagari}`,
  `ro:${l.roman}`,
]

export const wordScriptKeys = (w: Word): string[] => [
  `ar:${w.arabic}`,
  `de:${w.devanagari}`,
  `ro:${w.roman}`,
]

export const wordKeys = (w: Word): string[] => [
  ...wordScriptKeys(w),
  `en:${w.meaningEn}`,
  `hi:${w.meaningHi}`,
]

function normalize(s: string): string {
  return s.normalize('NFC').trim().toLowerCase()
}
