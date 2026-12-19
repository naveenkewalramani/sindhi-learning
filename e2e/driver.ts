// Plays a lesson or review in the real browser, answering every step correctly.
// The plan is rebuilt in Node from the same content and seed the page uses.
import { expect, type Page } from '@playwright/test'
import type { Exercise, LessonContent, Letter, Step, Word } from '../src/engine'

/** `Math.random` is pinned to this in the page, so the app's lesson seed is known. */
export const PINNED_RANDOM = 0.5
export const PINNED_SEED = Math.floor(PINNED_RANDOM * 2 ** 31)

export async function pinRandom(page: Page) {
  await page.addInitScript((value) => {
    Math.random = () => value
  }, PINNED_RANDOM)
}

/** Accessible names as the page renders them (Arabic script, English, no roman hints). */
function namer(content: LessonContent) {
  const letters = new Map<number, Letter>()
  const words = new Map<number, Word>(content.wordsById)
  for (const l of content.distractorPool.letters) letters.set(l.id, l)
  for (const w of content.distractorPool.words) words.set(w.id, w)
  for (const item of content.items) {
    if (item.kind === 'letter') letters.set(item.letter.id, item.letter)
    if (item.kind === 'word') words.set(item.word.id, item.word)
  }
  const letter = (id: number) => letters.get(id) ?? fail('letter', id)
  const word = (id: number) => words.get(id) ?? fail('word', id)
  return {
    word,
    option(exercise: Exercise, id: number): string {
      switch (exercise.type) {
        case 'letter-to-sound':
          return letter(id).roman
        case 'sound-to-letter':
          return letter(id).arabic
        case 'word-to-meaning':
          return word(id).meaningEn
        case 'meaning-to-word':
        case 'listen-pick':
          return word(id).arabic
        case 'build-sentence':
          throw new Error('not a choice exercise')
      }
    },
  }
}

function fail(kind: string, id: number): never {
  throw new Error(`${kind} ${id} is not in the fetched content`)
}

export async function playPlan(page: Page, plan: readonly Step[], content: LessonContent) {
  const names = namer(content)
  for (const step of plan) {
    if (step.type !== 'exercise') {
      await page.getByRole('button', { name: 'Continue' }).click()
      continue
    }
    const { exercise } = step
    if (exercise.type === 'build-sentence') {
      const bank = page.getByRole('group', { name: 'Word tiles' })
      for (const id of exercise.answerWordIds) {
        await bank
          .getByRole('button', { name: names.word(id).arabic, exact: true, disabled: false })
          .first()
          .click()
      }
    } else {
      await page
        .getByRole('radio', { name: names.option(exercise, exercise.answerId), exact: true })
        .check()
    }
    await page.getByRole('button', { name: 'Check' }).click()
    await expect(page.getByText('Correct!')).toBeVisible()
    await page.getByRole('button', { name: 'Continue' }).click()
  }
}
