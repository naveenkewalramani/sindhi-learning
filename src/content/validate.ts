import { baseLetters, clean, indexCourse, lessonsInOrder, parseRef, sentenceText } from './model.ts'
import { MAX_TIP_LENGTH, parseTipText, strayBraces } from './tips.ts'
import type { Course, LessonKind } from './types.ts'

const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/
const ARABIC = /^[\u0600-\u06FF\u0750-\u077F ]+$/
const DEVANAGARI = /^[\u0900-\u097F ]+$/
const ROMAN = /^[\p{Script=Latin}\u0300-\u036F\u02BE\u02BF' -]+$/u
const ALLOWED: Record<LessonKind, readonly string[]> = {
  alphabet: ['letter'],
  vocab: ['word'],
  sentences: ['word', 'sentence'],
}
const MIN_ITEMS = 3
const MAX_ITEMS = 8

/**
 * Everything that must hold before content reaches learners. Returns one message
 * per problem; empty means the course is valid. Used by tests and by the sync.
 */
export function validateCourse(course: Course): string[] {
  const problems: string[] = []
  const fail = (msg: string) => problems.push(msg)
  const index = indexCourse(course)

  // --- Keys and text ---------------------------------------------------------
  const checkKeys = (kind: string, keys: string[]) => {
    const seen = new Set<string>()
    for (const key of keys) {
      if (!KEY.test(key)) fail(`${kind} key "${key}": use lowercase letters, digits and dashes`)
      if (seen.has(key)) fail(`${kind} key "${key}" is used twice`)
      seen.add(key)
    }
  }
  checkKeys(
    'letter',
    course.letters.map((l) => l.key),
  )
  checkKeys(
    'word',
    course.words.map((w) => w.key),
  )
  checkKeys(
    'sentence',
    course.sentences.map((s) => s.key),
  )
  checkKeys(
    'unit',
    course.units.map((u) => u.slug),
  )
  checkKeys(
    'lesson',
    lessonsInOrder(course).map(({ lesson }) => lesson.slug),
  )

  const checkText = (where: string, field: string, value: string, pattern?: RegExp) => {
    if (clean(value) === '') return fail(`${where}: ${field} is empty`)
    if (value !== value.trim() || /\s{2,}/.test(value)) fail(`${where}: ${field} has stray spaces`)
    if (pattern && !pattern.test(clean(value)))
      fail(`${where}: ${field} "${value}" has characters from the wrong script`)
  }
  const unique = (where: string, values: string[]) => {
    const seen = new Map<string, number>()
    values.forEach((v, i) => {
      const k = clean(v).toLowerCase()
      const prev = seen.get(k)
      if (prev !== undefined) fail(`${where} "${v}" appears twice (#${prev + 1} and #${i + 1})`)
      else seen.set(k, i)
    })
  }

  for (const l of course.letters) {
    const at = `letter:${l.key}`
    checkText(at, 'arabic', l.arabic, ARABIC)
    checkText(at, 'devanagari', l.devanagari, DEVANAGARI)
    checkText(at, 'roman', l.roman, ROMAN)
    checkText(at, 'name', l.name, ROMAN)
  }
  unique(
    'letter arabic',
    course.letters.map((l) => l.arabic),
  )
  unique(
    'letter name',
    course.letters.map((l) => l.name),
  )

  for (const w of course.words) {
    const at = `word:${w.key}`
    checkText(at, 'arabic', w.arabic, ARABIC)
    checkText(at, 'devanagari', w.devanagari, DEVANAGARI)
    checkText(at, 'roman', w.roman, ROMAN)
    checkText(at, 'en', w.en)
    checkText(at, 'hi', w.hi)
  }
  // Meanings must differ: "pick the Sindhi for X" needs exactly one right answer.
  unique(
    'word meaning (en)',
    course.words.map((w) => w.en),
  )
  unique(
    'word meaning (hi)',
    course.words.map((w) => w.hi),
  )

  for (const s of course.sentences) {
    const at = `sentence:${s.key}`
    checkText(at, 'en', s.en)
    checkText(at, 'hi', s.hi)
    if (s.words.length < 2) fail(`${at}: needs at least two words to build`)
    for (const k of s.words) if (!index.words.has(k)) fail(`${at}: unknown word "${k}"`)
  }
  unique(
    'sentence',
    course.sentences.flatMap((s) => sentenceText(s, index.words)?.arabic ?? []),
  )

  // --- Structure and teaching order -----------------------------------------
  const taughtIn = new Map<string, string>() // item ref -> lesson slug
  const knownLetters = new Set<string>()
  const knownWords = new Set<string>()

  for (const { unit, lesson } of lessonsInOrder(course)) {
    const at = `lesson ${lesson.slug}`
    checkText(at, 'en', lesson.en)
    checkText(at, 'hi', lesson.hi)
    if (lesson.items.length < MIN_ITEMS || lesson.items.length > MAX_ITEMS)
      fail(`${at}: has ${lesson.items.length} items, keep between ${MIN_ITEMS} and ${MAX_ITEMS}`)

    let sentenceCount = 0

    for (const ref of lesson.items) {
      const { kind, key } = parseRef(ref)
      if (!ALLOWED[lesson.kind].includes(kind))
        fail(`${at}: a ${lesson.kind} lesson cannot teach ${ref}`)
      const earlier = taughtIn.get(ref)
      if (earlier) fail(`${at}: ${ref} is already taught in ${earlier}`)
      taughtIn.set(ref, lesson.slug)

      if (kind === 'letter') {
        const letter = index.letters.get(key)
        if (!letter) fail(`${at}: unknown ${ref}`)
        else baseLetters(letter.arabic).forEach((c) => knownLetters.add(c))
      } else if (kind === 'word') {
        const word = index.words.get(key)
        if (!word) {
          fail(`${at}: unknown ${ref}`)
          continue
        }
        // Words may only use letters from earlier lessons (spec §2). Lessons never mix
        // letters and words, so everything in knownLetters was taught in an earlier lesson.
        const missing = [...new Set(baseLetters(word.arabic))].filter((c) => !knownLetters.has(c))
        if (missing.length) fail(`${at}: ${ref} uses letters not taught yet: ${missing.join(' ')}`)
        knownWords.add(key)
      } else {
        sentenceCount++
        const sentence = index.sentences.get(key)
        if (!sentence) {
          fail(`${at}: unknown ${ref}`)
          continue
        }
        const notYet = sentence.words.filter((k) => !knownWords.has(k))
        if (notYet.length) fail(`${at}: ${ref} uses words not taught yet: ${notYet.join(', ')}`)
      }
    }
    if (lesson.kind === 'sentences' && sentenceCount === 0) fail(`${at}: has no sentence`)

    if (lesson.tip) {
      for (const lang of ['en', 'hi'] as const) {
        const text = lesson.tip[lang]
        checkText(`${at} tip`, lang, text)
        if (clean(text).length > MAX_TIP_LENGTH)
          fail(`${at} tip: ${lang} is longer than ${MAX_TIP_LENGTH} characters`)
        if (strayBraces(text)) fail(`${at} tip: ${lang} has a malformed {word:key} placeholder`)
        for (const part of parseTipText(text)) {
          if (!('ref' in part)) continue
          const { kind, key } = part.ref
          const ref = `${kind}:${key}` as const
          // Taught in this lesson or earlier: taughtIn already includes this lesson's items.
          if (!taughtIn.has(ref)) fail(`${at} tip: ${ref} is not taught by this lesson yet`)
        }
      }
    }
    if (unit.lessons.length === 0) fail(`unit ${unit.slug}: has no lessons`)
  }

  // Everything authored is taught somewhere.
  for (const l of course.letters)
    if (!taughtIn.has(`letter:${l.key}`)) fail(`letter:${l.key} is never taught`)
  for (const w of course.words)
    if (!taughtIn.has(`word:${w.key}`)) fail(`word:${w.key} is never taught`)
  for (const s of course.sentences)
    if (!taughtIn.has(`sentence:${s.key}`)) fail(`sentence:${s.key} is never taught`)

  return problems
}
