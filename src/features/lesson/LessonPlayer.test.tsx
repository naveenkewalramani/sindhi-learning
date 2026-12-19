import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { buildLessonPlan, type LessonContent } from '../../engine'
import { greetingsLesson, sentenceLesson } from '../../engine/fixtures'
import { answer, optionName, playThrough } from '../../test/lessonDriver'
import { LessonPlayer } from './LessonPlayer'

const SEED = 42

function renderPlayer(
  content: LessonContent,
  onRestart = vi.fn(),
  hints: { showRoman?: boolean; hintsOnRequest?: boolean } = {},
) {
  const router = createMemoryRouter(
    [
      {
        path: '/lesson',
        element: (
          <LessonPlayer
            content={content}
            title="Test lesson"
            seed={SEED}
            script="arabic"
            showRoman={hints.showRoman ?? false}
            hintsOnRequest={hints.hintsOnRequest ?? false}
            lang="en"
            audioUrl={(p) => `/audio/${p}`}
            onRestart={onRestart}
          />
        ),
      },
      { path: '/home', element: <p>home page</p> },
    ],
    { initialEntries: ['/lesson'] },
  )
  render(<RouterProvider router={router} />)
  return { onRestart, router }
}

describe('LessonPlayer', () => {
  it('teaches a new word before testing it', () => {
    renderPlayer(greetingsLesson)
    expect(screen.getByText('New word')).toBeInTheDocument()
    expect(screen.getByText('hello')).toBeInTheDocument()
    expect(screen.getByText('سلام')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  })

  it('completes a vocab lesson with all answers right', async () => {
    renderPlayer(greetingsLesson)
    await playThrough(buildLessonPlan(greetingsLesson, { seed: SEED }))
    expect(screen.getByRole('heading', { name: 'Lesson complete!' })).toBeInTheDocument()
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('re-asks missed exercises and reports accuracy', async () => {
    const plan = buildLessonPlan(greetingsLesson, { seed: SEED })
    const exercises = plan.flatMap((s) => (s.type === 'exercise' ? [s.exercise] : []))
    const missOne = exercises[0]!.id

    renderPlayer(greetingsLesson)
    await playThrough(plan, (e) => e.id === missOne)

    const expected = Math.round(((exercises.length - 1) / exercises.length) * 100)
    expect(screen.getByText(`${expected}%`)).toBeInTheDocument()
    const stats = screen.getByText('Mistakes').closest('div')!
    expect(within(stats).getByText('1')).toBeInTheDocument()
  })

  it('shows the correct answer after a wrong one', async () => {
    const plan = buildLessonPlan(greetingsLesson, { seed: SEED })
    const user = userEvent.setup()
    renderPlayer(greetingsLesson)
    await user.click(screen.getByRole('button', { name: 'Continue' })) // teaching card
    const step = plan[1]!
    if (step.type !== 'exercise' || step.exercise.type === 'build-sentence') {
      throw new Error('expected a choice exercise after the teaching card')
    }
    await answer(user, step.exercise, false)
    expect(screen.getByText('Correct answer:')).toBeInTheDocument()
    expect(
      screen
        .getByRole('radio', { name: optionName(step.exercise, step.exercise.answerId) })
        .closest('label'),
    ).toHaveClass('option--answer')
  })

  it('builds a sentence from tiles, in reading order', async () => {
    renderPlayer(sentenceLesson)
    await playThrough(buildLessonPlan(sentenceLesson, { seed: SEED }))
    expect(screen.getByRole('heading', { name: 'Lesson complete!' })).toBeInTheDocument()
  })

  it('supports the keyboard: number keys choose, Enter checks', async () => {
    const plan = buildLessonPlan(greetingsLesson, { seed: SEED })
    const step = plan[1]!
    if (step.type !== 'exercise' || step.exercise.type === 'build-sentence')
      throw new Error('setup')
    const user = userEvent.setup()
    renderPlayer(greetingsLesson)
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    const position = step.exercise.optionIds.indexOf(step.exercise.answerId) + 1
    await user.keyboard(String(position))
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Correct!')).toBeInTheDocument()
  })

  it('offers to practise again from the end screen', async () => {
    const { onRestart } = renderPlayer(greetingsLesson)
    const user = await playThrough(buildLessonPlan(greetingsLesson, { seed: SEED }))
    await user.click(screen.getByRole('button', { name: 'Practice again' }))
    expect(onRestart).toHaveBeenCalledOnce()
  })

  describe('pronunciation hints', () => {
    // plan[1] is "what does this word mean?" for سلام (salām).
    const promptRoman = () => screen.queryByText('salām')

    it('shows romanization straight away for beginners', async () => {
      renderPlayer(greetingsLesson, vi.fn(), { showRoman: true })
      await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
      expect(screen.getByText('What does this word mean?')).toBeInTheDocument()
      expect(promptRoman()).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /Show pronunciation hint/ }),
      ).not.toBeInTheDocument()
    })

    it('hides it for heritage learners until they ask', async () => {
      const user = userEvent.setup()
      renderPlayer(greetingsLesson, vi.fn(), { showRoman: true, hintsOnRequest: true })
      await user.click(screen.getByRole('button', { name: 'Continue' }))
      expect(promptRoman()).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /Show pronunciation hint/ }))
      expect(promptRoman()).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /Show pronunciation hint/ }),
      ).not.toBeInTheDocument()
    })

    it('reveals the hint with the H key', async () => {
      const user = userEvent.setup()
      renderPlayer(greetingsLesson, vi.fn(), { showRoman: true, hintsOnRequest: true })
      await user.click(screen.getByRole('button', { name: 'Continue' }))
      await user.keyboard('h')
      expect(promptRoman()).toBeInTheDocument()
    })

    it('still shows romanization on teaching cards', () => {
      renderPlayer(greetingsLesson, vi.fn(), { showRoman: true, hintsOnRequest: true })
      expect(promptRoman()).toBeInTheDocument()
    })

    it('offers no hint button when hints are switched off', async () => {
      renderPlayer(greetingsLesson, vi.fn(), { showRoman: false, hintsOnRequest: true })
      await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
      expect(
        screen.queryByRole('button', { name: /Show pronunciation hint/ }),
      ).not.toBeInTheDocument()
    })
  })

  describe('grammar tips', () => {
    const tip = {
      en: [
        { text: 'Greet anyone with ' },
        { sindhi: { arabic: 'سلام', devanagari: 'सलाम', roman: 'salām' } },
        { text: '.' },
      ],
      hi: [{ text: 'किसी को भी नमस्ते कहें।' }],
    }

    it('shows the tip first, with Sindhi in the learner’s script', async () => {
      renderPlayer({ ...greetingsLesson, tip })
      const card = screen.getByRole('region', { name: /Grammar tip/ })
      expect(card).toHaveTextContent('Greet anyone with سلام.')
      expect(within(card).queryByText('(salām)')).not.toBeInTheDocument()

      await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }))
      expect(screen.getByText('New word')).toBeInTheDocument()
    })

    it('adds the pronunciation hint when hints are on', () => {
      renderPlayer({ ...greetingsLesson, tip }, vi.fn(), { showRoman: true })
      expect(screen.getByText('(salām)')).toBeInTheDocument()
    })

    it('still completes the lesson', async () => {
      const content = { ...greetingsLesson, tip }
      renderPlayer(content)
      await playThrough(buildLessonPlan(content, { seed: SEED }))
      expect(await screen.findByRole('heading', { name: 'Lesson complete!' })).toBeInTheDocument()
    })
  })
})
