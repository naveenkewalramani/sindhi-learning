import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { greetingsLesson } from '../../engine/fixtures'
import { HomePage } from '../../pages/HomePage'
import {
  fakeLessonApi,
  fakeProfileApi,
  fakeSession,
  makeProfile,
  renderApp,
} from '../../test/renderApp'
import { LessonNotFoundError, type LoadedLesson, type UnitSummary } from './lessonApi'
import { LessonPage } from './LessonPage'

const course: UnitSummary[] = [
  {
    id: 1,
    slug: 'greetings-family',
    titleEn: 'Greetings & family',
    titleHi: 'अभिवादन और परिवार',
    lessons: [
      { id: 7, slug: 'greetings', titleEn: 'Greetings', titleHi: 'अभिवादन', kind: 'vocab' },
    ],
  },
]

const loaded: LoadedLesson = {
  meta: { ...course[0]!.lessons[0]!, unitTitleEn: 'Greetings & family', unitTitleHi: '' },
  content: greetingsLesson,
}

const routes = [
  { path: '/home', element: <HomePage /> },
  { path: '/lesson/:lessonId', element: <LessonPage /> },
]

function setup(
  initialPath: string,
  lesson = fakeLessonApi(),
  profile = makeProfile({ onboarded_at: '2026-12-05' }),
) {
  return renderApp({
    routes,
    initialPath,
    session: fakeSession,
    services: { lesson, profile: fakeProfileApi(profile) },
  })
}

describe('Home', () => {
  it('lists units and lessons in the learner’s language and opens a lesson', async () => {
    const lesson = fakeLessonApi({
      getCourse: vi.fn(async () => course),
      getLesson: vi.fn(async () => loaded),
    })
    setup('/home', lesson)

    expect(await screen.findByRole('heading', { name: /Greetings & family/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: /Greetings/ }))

    expect(screen.getByTestId('location')).toHaveTextContent('/lesson/7')
    expect(await screen.findByText('New word')).toBeInTheDocument()
    expect(lesson.getLesson).toHaveBeenCalledWith(7)
  })

  it('switches to Hindi titles for Hindi learners', async () => {
    setup(
      '/home',
      fakeLessonApi({ getCourse: vi.fn(async () => course) }),
      makeProfile({ onboarded_at: '2026-12-05', support_lang: 'hi' }),
    )
    expect(await screen.findByRole('heading', { name: /अभिवादन और परिवार/ })).toBeInTheDocument()
  })
})

describe('LessonPage', () => {
  it('says so when the lesson does not exist', async () => {
    setup(
      '/lesson/999',
      fakeLessonApi({
        getLesson: vi.fn(async () => {
          throw new LessonNotFoundError(999)
        }),
      }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('This lesson doesn’t exist.')
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('offers a retry when loading fails, and recovers', async () => {
    // Network errors retry with backoff before the error shows; skip the waiting.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const getLesson = vi
      .fn<(id: number) => Promise<LoadedLesson>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(loaded)
    setup('/lesson/7', fakeLessonApi({ getLesson }))
    await vi.runAllTimersAsync()
    vi.useRealTimers()

    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t load this lesson')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('New word')).toBeInTheDocument()
  })
})
