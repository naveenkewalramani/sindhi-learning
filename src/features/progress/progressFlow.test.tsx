import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RequireOnboarded } from '../../app/guards'
import { buildLessonPlan } from '../../engine'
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
import type { LoadedLesson, UnitSummary } from '../lesson/lessonApi'
import { LessonPage } from '../lesson/LessonPage'
import type { ProgressApi } from './progressApi'
import { localDate } from './streak'

const lesson = (id: number, titleEn: string) => ({
  id,
  slug: titleEn.toLowerCase(),
  titleEn,
  titleHi: titleEn,
  kind: 'vocab' as const,
})
const course: UnitSummary[] = [
  {
    id: 1,
    slug: 'u1',
    titleEn: 'Greetings & family',
    titleHi: 'अभिवादन और परिवार',
    lessons: [lesson(7, 'Greetings'), lesson(8, 'Family'), lesson(9, 'Friends')],
  },
]
const loaded: LoadedLesson = {
  meta: { ...lesson(7, 'Greetings'), unitTitleEn: '', unitTitleHi: '' },
  content: greetingsLesson,
}
const QUEUE_KEY = 'sindhi.pendingCompletions.user-1'

function setup(
  path: string,
  options: {
    progress?: ProgressApi
    storage?: ReturnType<typeof memoryStore>
    profile?: Parameters<typeof makeProfile>[0]
  } = {},
) {
  const progress = options.progress ?? fakeProgressApi()
  const storage = options.storage ?? memoryStore()
  renderApp({
    routes: [
      {
        element: <RequireOnboarded />,
        children: [
          { path: '/home', element: <HomePage /> },
          { path: '/lesson/:lessonId', element: <LessonPage /> },
        ],
      },
    ],
    initialPath: path,
    session: fakeSession,
    services: {
      lesson: fakeLessonApi({
        getCourse: vi.fn(async () => course),
        getLesson: vi.fn(async () => loaded),
      }),
      progress,
      storage,
      profile: fakeProfileApi(
        makeProfile({ onboarded_at: '2026-12-05', show_roman: false, ...options.profile }),
      ),
    },
  })
  return { progress, storage }
}

/** LessonPage seeds each run from Math.random; pin it so the test knows the plan. */
function pinSeed() {
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  return buildLessonPlan(greetingsLesson, { seed: Math.floor(0.5 * 2 ** 31) })
}

afterEach(() => vi.restoreAllMocks())

describe('finishing a lesson', () => {
  it('saves the result and shows XP and streak', async () => {
    const plan = pinSeed()
    const { progress, storage } = setup('/lesson/7')
    expect(await screen.findByText('New word')).toBeInTheDocument()

    await playThrough(plan)

    expect(await screen.findByText('+20')).toBeInTheDocument()
    expect(progress.completeLesson).toHaveBeenCalledOnce()
    expect(progress.completeLesson).toHaveBeenCalledWith({
      completionId: expect.any(String),
      lessonId: 7,
      score: 100,
      timeZone: expect.any(String),
    })
    expect(screen.getByText('Day streak')).toBeInTheDocument()
    expect(storage.getItem(QUEUE_KEY)).toBeNull()
  })

  it('keeps the result on the device when offline', async () => {
    const plan = pinSeed()
    const { storage } = setup('/lesson/7', {
      progress: fakeProgressApi({
        completeLesson: vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        }),
      }),
    })
    await screen.findByText('New word')
    await playThrough(plan)

    expect(await screen.findByText(/You seem to be offline/)).toBeInTheDocument()
    const queued = JSON.parse(storage.getItem(QUEUE_KEY) ?? '[]') as { lessonId: number }[]
    expect(queued).toEqual([expect.objectContaining({ lessonId: 7, score: 100 })])
  })

  it('drops a result the server rejects outright', async () => {
    const plan = pinSeed()
    const { storage } = setup('/lesson/7', {
      progress: fakeProgressApi({
        completeLesson: vi.fn(async () => {
          throw { code: 'P0002', message: 'lesson not found' }
        }),
      }),
    })
    await screen.findByText('New word')
    await playThrough(plan)

    expect(await screen.findByText('We couldn’t save this result.')).toBeInTheDocument()
    expect(storage.getItem(QUEUE_KEY)).toBeNull()
  })
})

describe('queued results', () => {
  const pending = {
    completionId: 'pending-1',
    lessonId: 7,
    score: 80,
    timeZone: 'Asia/Kolkata',
  }

  it('are sent on the next app load', async () => {
    const storage = memoryStore({ [QUEUE_KEY]: JSON.stringify([pending]) })
    const { progress } = setup('/home', { storage })

    await waitFor(() => expect(progress.completeLesson).toHaveBeenCalledWith(pending))
    await waitFor(() => expect(storage.getItem(QUEUE_KEY)).toBeNull())
  })

  it('stay queued while still offline, and go out when the browser reconnects', async () => {
    const storage = memoryStore({ [QUEUE_KEY]: JSON.stringify([pending]) })
    const completeLesson = vi
      .fn<ProgressApi['completeLesson']>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue({
        xpEarned: 18,
        totalXp: 18,
        streak: 1,
        firstCompletion: true,
        bestScore: 80,
      })
    setup('/home', { storage, progress: fakeProgressApi({ completeLesson }) })

    await waitFor(() => expect(completeLesson).toHaveBeenCalledOnce())
    expect(storage.getItem(QUEUE_KEY)).not.toBeNull()

    window.dispatchEvent(new Event('online'))
    await waitFor(() => expect(storage.getItem(QUEUE_KEY)).toBeNull())
    expect(completeLesson).toHaveBeenCalledTimes(2)
  })
})

describe('home path', () => {
  it('shows done, next and locked lessons with streak and XP', async () => {
    setup('/home', {
      progress: fakeProgressApi({ getProgress: vi.fn(async () => new Map([[7, 90]])) }),
      profile: { xp: 120, streak_count: 3, last_active_date: localDate() },
    })

    const done = await screen.findByRole('link', { name: /Greetings/ })
    expect(within(done).getByText('Best 90%')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Family/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.queryByRole('link', { name: /Friends/ })).not.toBeInTheDocument()
    expect(screen.getByText('Friends').closest('.lesson-card')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByText('3-day streak')).toBeInTheDocument()
    expect(screen.getByText('120 XP')).toBeInTheDocument()
  })

  it('sends a learner who opens a locked lesson back to the path', async () => {
    setup('/lesson/9')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/home'))
    expect(await screen.findByText(/Finish the lessons before it/)).toBeInTheDocument()
  })
})
