import { useQuery } from '@tanstack/react-query'
import { useServices } from '../../app/services'
import { LessonNotFoundError } from './lessonApi'

// Content rarely changes, so it is cached for the session.
const CONTENT_STALE_TIME = 1000 * 60 * 60

/** Exponential backoff (1 s, 2 s, 4 s) for flaky networks; a missing lesson never retries. */
const retry = (failureCount: number, error: Error) =>
  !(error instanceof LessonNotFoundError) && failureCount < 3
const retryDelay = (attempt: number) => Math.min(1000 * 2 ** attempt, 8000)

export function useCourse() {
  const { lesson } = useServices()
  return useQuery({
    queryKey: ['course'],
    queryFn: () => lesson.getCourse(),
    staleTime: CONTENT_STALE_TIME,
    retry,
    retryDelay,
  })
}

export function useLesson(lessonId: number) {
  const { lesson } = useServices()
  return useQuery({
    queryKey: ['lesson', lessonId],
    queryFn: () => lesson.getLesson(lessonId),
    enabled: Number.isInteger(lessonId) && lessonId > 0,
    staleTime: CONTENT_STALE_TIME,
    retry,
    retryDelay,
  })
}
