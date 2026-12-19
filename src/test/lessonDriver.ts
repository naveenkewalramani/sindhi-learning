// Drives the real lesson UI through a plan. Shared by player and page tests.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import type { Exercise, Step } from '../engine'
import { letters, wordsById } from '../engine/fixtures'

const word = (id: number) => wordsById.get(id)!
const letter = (id: number) => letters.find((l) => l.id === id)!

/** Visible label of an option id, matching how OptionLabel renders it (Arabic, English, no roman). */
export function optionName(exercise: Exercise, id: number): string {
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
}

export async function answer(
  user: ReturnType<typeof userEvent.setup>,
  exercise: Exercise,
  correct: boolean,
) {
  if (exercise.type === 'build-sentence') {
    const ids = correct ? exercise.answerWordIds : [...exercise.answerWordIds].reverse()
    const bank = screen.getByRole('group', { name: 'Word tiles' })
    for (const id of ids)
      await user.click(within(bank).getByRole('button', { name: word(id).arabic }))
  } else {
    const id = correct
      ? exercise.answerId
      : exercise.optionIds.find((o) => o !== exercise.answerId)!
    await user.click(screen.getByRole('radio', { name: optionName(exercise, id) }))
  }
  await user.click(screen.getByRole('button', { name: 'Check' }))
}

/** Walks the real UI through a plan, missing the first attempt of exercises picked by `miss`. */
export async function playThrough(plan: Step[], miss: (e: Exercise) => boolean = () => false) {
  const user = userEvent.setup()
  const queue = [...plan]
  const missed = new Set<string>()
  while (queue.length > 0) {
    const step = queue.shift()!
    if (step.type !== 'exercise') {
      await user.click(screen.getByRole('button', { name: 'Continue' }))
      continue
    }
    const wrong = miss(step.exercise) && !missed.has(step.exercise.id)
    await answer(user, step.exercise, !wrong)
    expect(await screen.findByText(wrong ? 'Not quite' : 'Correct!')).toBeInTheDocument()
    if (wrong) {
      missed.add(step.exercise.id)
      queue.push(step) // the engine re-queues it at the end
    }
    await user.click(screen.getByRole('button', { name: 'Continue' }))
  }
  return user
}
