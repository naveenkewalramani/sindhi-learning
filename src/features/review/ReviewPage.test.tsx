import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RequireOnboarded } from '../../app/guards'
import { buildReviewPlan, exerciseItem, type LessonContent } from '../../engine'
import { greetingsLesson } from '../../engine/fixtures'
import { HomePage } from '../../pages/HomePage'
import { playThrough } from '../../test/lessonDriver'
import {
  fakeLessonApi,
  fakeProfileApi,
  fakeProgressApi,
  fakeSession,
  makeProfile,
  memoryStore,
  renderApp,
} from '../../test/renderApp'
import type { ProgressApi, ReviewSummary } from '../progress/progressApi'
import { localDate, previousDate } from '../progress/streak'
import { ReviewPage } from './ReviewPage'

const QUEUE_KEY = 'sindhi.pendingReviews.user-1'
const today = localDate()
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function setup(
  path: string,
  options: { review?: LessonContent; summary?: ReviewSummary; progress?: ProgressApi } = {},
) {
  const progress =
    options.progress ??
    fakeProgressApi({
      getReviewSummary: vi.fn(
        async () => options.summary ?? { due: 0, learned: 0, nextDueOn: null },
      ),
    })
  const storage = memoryStore()
  renderApp({
    routes: [
      {
        element: <RequireOnboarded />,
        children: [
          { path: '/home', element: <HomePage /> },
          { path: '/review', element: <ReviewPage /> },
        ],
      },
    ],
    initialPath: path,
    session: fakeSession,
    services: {
      lesson: fakeLessonApi({
        getReview: vi.fn(async () => options.review ?? greetingsLesson),
      }),
      progress,
      storage,
      profile: fakeProfileApi(
        makeProfile({ onboarded_at: previousDate(today), show_roman: false }),
      ),
    },
  })
  return { progress, storage }
}

function pinSeed() {
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  return buildReviewPlan(greetingsLesson, { seed: Math.floor(0.5 * 2 ** 31) })
}

afterEach(() => vi.restoreAllMocks())

describe('review session', () => {
  it('sends a result per item, wrong only where the first try missed', async () => {
    const plan = pinSeed()
    const { progress, storage } = setup('/review')
    const first = plan[0]
    if (first?.type !== 'exercise') throw new Error('review plans start with an exercise')
    const missed = exerciseItem(first.exercise)

    await screen.findByRole('progressbar', { name: 'Review progress' })
    await playThrough(plan, (e) => e.id === first.exercise.id)

    expect(await screen.findByRole('heading', { name: 'Review done!' })).toBeInTheDocument()
    expect(progress.completeReview).toHaveBeenCalledOnce()
    const [input] = vi.mocked(progress.completeReview).mock.calls[0]!
    expect(input.results).toHaveLength(greetingsLesson.items.length)
    for (const r of input.results) {
      const isMissed = r.kind === missed.kind && r.id === missed.id
      expect(r.correct).toBe(!isMissed)
    }
    expect(await screen.findByText(`+${greetingsLesson.items.length - 1}`)).toBeInTheDocument()
    expect(storage.getItem(QUEUE_KEY)).toBeNull()
    // A review isn't repeated on the spot: the next one is scheduled.
    expect(screen.queryByRole('button', { name: 'Practice again' })).not.toBeInTheDocument()
  })

  it('keeps the result for later when offline', async () => {
    const plan = pinSeed()
    const { storage } = setup('/review', {
      progress: fakeProgressApi({
        completeReview: vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        }),
      }),
    })
    await screen.findByRole('progressbar', { name: 'Review progress' })
    await playThrough(plan)

    expect(await screen.findByText(/You seem to be offline/)).toBeInTheDocument()
    expect(JSON.parse(storage.getItem(QUEUE_KEY) ?? '[]')).toHaveLength(1)
  })

  it('says when the next review is if nothing is due', async () => {
    setup('/review', {
      review: { items: [], distractorPool: { letters: [], words: [] }, wordsById: new Map() },
      summary: { due: 0, learned: 4, nextDueOn: addDays(today, 1) },
    })
    expect(await screen.findByRole('heading', { name: /All caught up/ })).toBeInTheDocument()
    expect(await screen.findByText('Your next review is tomorrow.')).toBeInTheDocument()
  })
})

describe('Home review card', () => {
  it('stays hidden until something is learned', async () => {
    setup('/home')
    expect(await screen.findByRole('heading', { name: 'Your path' })).toBeInTheDocument()
    expect(screen.queryByText('Review')).not.toBeInTheDocument()
  })

  it('links to the review when items are due', async () => {
    setup('/home', { summary: { due: 3, learned: 8, nextDueOn: today } })
    const card = await screen.findByRole('link', { name: /3 items to review/ })
    expect(card).toHaveAttribute('href', '/review')

    await userEvent.setup().click(card)
    expect(await screen.findByRole('progressbar', { name: 'Review progress' })).toBeInTheDocument()
  })

  it('shows when the next review is once caught up', async () => {
    setup('/home', { summary: { due: 0, learned: 8, nextDueOn: addDays(today, 3) } })
    expect(await screen.findByText('All caught up')).toBeInTheDocument()
    expect(screen.getByText('Next review in 3 days')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /to review/ })).not.toBeInTheDocument()
  })
})
