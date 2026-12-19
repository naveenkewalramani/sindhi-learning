import { letterKeys, pickDistractors, wordKeys, wordScriptKeys } from './distractors'
import { createRng, shuffle, type Rng } from './rng'
import type {
  BuildSentenceExercise,
  ChoiceExercise,
  ChoiceExerciseType,
  Exercise,
  ItemRef,
  LessonContent,
  Letter,
  Sentence,
  Step,
  Tile,
  Word,
} from './types'

export const MAX_EXERCISES = 12
export const OPTION_COUNT = 4
const MIN_OPTIONS = 2

export interface PlanOptions {
  seed: number
  /** Cap on exercises (teaching cards don't count). Default 12. */
  maxExercises?: number
}

/**
 * Turns lesson items into an ordered list of steps:
 *
 * 1. Introduce — for each item: teaching card, then a recognition exercise.
 * 2. Practice — production exercises (harder direction), round-robin across
 *    items so every item gets practice before any item gets a second one,
 *    then shuffled with no item repeated back-to-back.
 * 3. Finale — sentence building, always kept.
 *
 * The cap trims practice only; introduction and finale preserve coverage.
 */
export function buildLessonPlan(content: LessonContent, options: PlanOptions): Step[] {
  const rng = createRng(options.seed)
  const maxExercises = options.maxExercises ?? MAX_EXERCISES

  const letterPool = uniqueById([
    ...content.items.flatMap((i) => (i.kind === 'letter' ? [i.letter] : [])),
    ...content.distractorPool.letters,
  ])
  const wordPool = uniqueById([
    ...content.items.flatMap((i) => (i.kind === 'word' ? [i.word] : [])),
    ...content.distractorPool.words,
  ])

  const intro: Step[] = []
  const practiceByItem: Exercise[][] = []
  const finale: Exercise[] = []

  for (const item of content.items) {
    switch (item.kind) {
      case 'letter': {
        const { letter } = item
        intro.push({ type: 'teach', item: { kind: 'letter', id: letter.id } })
        pushIfPresent(intro, letterChoice('letter-to-sound', letter, letterPool, rng))
        practiceByItem.push(compact([letterChoice('sound-to-letter', letter, letterPool, rng)]))
        break
      }
      case 'word': {
        const { word } = item
        intro.push({ type: 'teach', item: { kind: 'word', id: word.id } })
        pushIfPresent(intro, wordChoice('word-to-meaning', word, wordPool, rng))
        practiceByItem.push(
          compact([
            word.audioPath ? wordChoice('listen-pick', word, wordPool, rng) : null,
            wordChoice('meaning-to-word', word, wordPool, rng),
          ]),
        )
        break
      }
      case 'sentence': {
        const { sentence } = item
        intro.push({ type: 'teach', item: { kind: 'sentence', id: sentence.id } })
        finale.push(buildSentence(sentence, content.wordsById, wordPool, rng))
        break
      }
    }
  }

  const introExerciseCount = intro.filter((s) => s.type === 'exercise').length
  const budget = Math.max(0, maxExercises - introExerciseCount - finale.length)
  const practice = spreadOut(shuffle(roundRobin(practiceByItem, budget), rng))

  const tip: Step[] = content.tip ? [{ type: 'tip', tip: content.tip }] : []
  return [...tip, ...intro, ...practice.map(toStep), ...finale.map(toStep)]
}

/** Most items a review session asks about. */
export const MAX_REVIEW_ITEMS = 15

/**
 * Review: one recall exercise per due item, no teaching cards. Getting it right
 * the first time is what moves the item to a longer interval, so each item is
 * asked exactly once (wrong answers are still re-queued until answered).
 * Exercise types are mixed, leaning on production (meaning → Sindhi, listening).
 */
export function buildReviewPlan(content: LessonContent, options: PlanOptions): Step[] {
  const rng = createRng(options.seed)
  const letterPool = uniqueById([
    ...content.items.flatMap((i) => (i.kind === 'letter' ? [i.letter] : [])),
    ...content.distractorPool.letters,
  ])
  const wordPool = uniqueById([
    ...content.items.flatMap((i) => (i.kind === 'word' ? [i.word] : [])),
    ...content.distractorPool.words,
  ])
  const pick = <T>(options: T[]): T => options[Math.floor(rng() * options.length)] as T

  const exercises = content.items.slice(0, MAX_REVIEW_ITEMS).flatMap((item): Exercise[] => {
    switch (item.kind) {
      case 'letter': {
        const types: ChoiceExerciseType[] = ['sound-to-letter', 'letter-to-sound']
        const first = pick(types)
        const exercise =
          letterChoice(first, item.letter, letterPool, rng) ??
          letterChoice(
            types.find((t) => t !== first) as ChoiceExerciseType,
            item.letter,
            letterPool,
            rng,
          )
        return exercise ? [exercise] : []
      }
      case 'word': {
        const types: ChoiceExerciseType[] = item.word.audioPath
          ? ['listen-pick', 'meaning-to-word', 'meaning-to-word', 'word-to-meaning']
          : ['meaning-to-word', 'meaning-to-word', 'word-to-meaning']
        const first = pick(types)
        const exercise =
          wordChoice(first, item.word, wordPool, rng) ??
          wordChoice('word-to-meaning', item.word, wordPool, rng)
        return exercise ? [exercise] : []
      }
      case 'sentence':
        return [buildSentence(item.sentence, content.wordsById, wordPool, rng)]
    }
  })

  return spreadOut(shuffle(exercises, rng)).map(toStep)
}

/** The letter, word or sentence an exercise asks about. */
export function exerciseItem(exercise: Exercise): ItemRef {
  return exercise.type === 'build-sentence'
    ? { kind: 'sentence', id: exercise.sentenceId }
    : { kind: exercise.itemKind, id: exercise.promptId }
}

// ---------------------------------------------------------------------------
// Exercise builders
// ---------------------------------------------------------------------------

function letterChoice(
  type: ChoiceExerciseType,
  letter: Letter,
  pool: Letter[],
  rng: Rng,
): ChoiceExercise | null {
  return choice(type, 'letter', letter, pool, letterKeys, rng)
}

function wordChoice(
  type: ChoiceExerciseType,
  word: Word,
  pool: Word[],
  rng: Rng,
): ChoiceExercise | null {
  return choice(type, 'word', word, pool, wordKeys, rng)
}

function choice<T extends { id: number }>(
  type: ChoiceExerciseType,
  itemKind: 'letter' | 'word',
  target: T,
  pool: T[],
  keys: (item: T) => string[],
  rng: Rng,
): ChoiceExercise | null {
  const distractors = pickDistractors([target], pool, OPTION_COUNT - 1, keys, rng)
  if (distractors.length < MIN_OPTIONS - 1) return null // nothing to choose between
  return {
    id: `${type}:${target.id}`,
    type,
    itemKind,
    promptId: target.id,
    optionIds: shuffle([target.id, ...distractors.map((d) => d.id)], rng),
    answerId: target.id,
  }
}

function buildSentence(
  sentence: Sentence,
  wordsById: ReadonlyMap<number, Word>,
  pool: Word[],
  rng: Rng,
): BuildSentenceExercise {
  const sentenceWords = sentence.tokenWordIds.map((id) => {
    const word = wordsById.get(id)
    if (!word) throw new Error(`Sentence ${sentence.id} references missing word ${id}`)
    return word
  })

  // Tiles show only script text, so only script keys matter for confusability.
  const extraCount = 2 + Math.floor(rng() * 2) // 2–3 decoy tiles
  const decoys = pickDistractors(sentenceWords, pool, extraCount, wordScriptKeys, rng)

  const tiles: Tile[] = [...sentence.tokenWordIds, ...decoys.map((d) => d.id)].map((wordId, i) => ({
    key: `tile-${i}`,
    wordId,
  }))

  return {
    id: `build-sentence:${sentence.id}`,
    type: 'build-sentence',
    sentenceId: sentence.id,
    tiles: shuffleAwayFromAnswer(tiles, sentence.tokenWordIds, rng),
    answerWordIds: [...sentence.tokenWordIds],
  }
}

/**
 * Shuffles tiles, guaranteeing they don't start out already in the answer order.
 * If the shuffle lands on the answer, swap the first tile with the first tile that
 * shows a different word — deterministic, no retry loop, works for any RNG.
 */
export function shuffleAwayFromAnswer(tiles: Tile[], answer: number[], rng: Rng): Tile[] {
  const out = shuffle(tiles, rng)
  if (!startsWithAnswer(out, answer)) return out
  const swapWith = out.findIndex((t) => t.wordId !== out[0]?.wordId)
  if (swapWith > 0) [out[0], out[swapWith]] = [out[swapWith] as Tile, out[0] as Tile]
  return out
}

function startsWithAnswer(tiles: Tile[], answer: number[]): boolean {
  return answer.length > 1 && answer.every((id, i) => tiles[i]?.wordId === id)
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Takes the 1st exercise of every item, then the 2nd, ... until `budget`. */
function roundRobin(groups: Exercise[][], budget: number): Exercise[] {
  const out: Exercise[] = []
  const depth = Math.max(0, ...groups.map((g) => g.length))
  for (let round = 0; round < depth; round++) {
    for (const group of groups) {
      const exercise = group[round]
      if (exercise && out.length < budget) out.push(exercise)
    }
  }
  return out
}

/** Greedy pass that avoids the same item appearing twice in a row where possible. */
function spreadOut(exercises: Exercise[]): Exercise[] {
  const out = [...exercises]
  for (let i = 1; i < out.length; i++) {
    if (itemKey(out[i]) !== itemKey(out[i - 1])) continue
    const swapWith = out.findIndex((e, j) => j > i && itemKey(e) !== itemKey(out[i - 1]))
    if (swapWith !== -1) [out[i], out[swapWith]] = [out[swapWith] as Exercise, out[i] as Exercise]
  }
  return out
}

function itemKey(exercise: Exercise | undefined): string {
  if (!exercise) return ''
  const { kind, id } = exerciseItem(exercise)
  return `${kind}:${id}`
}

function toStep(exercise: Exercise): Step {
  return { type: 'exercise', exercise }
}

function pushIfPresent(steps: Step[], exercise: Exercise | null): void {
  if (exercise) steps.push(toStep(exercise))
}

function compact<T>(items: (T | null)[]): T[] {
  return items.filter((x): x is T => x !== null)
}

function uniqueById<T extends { id: number }>(items: T[]): T[] {
  return [...new Map(items.map((i) => [i.id, i])).values()]
}
