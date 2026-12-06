import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useServices, useSession } from '../../app/services'
import type { Profile } from '../profile/profileApi'
import { profileKey } from '../profile/useProfile'
import { createCompletionQueue, createReviewQueue } from './completionQueue'
import {
  isPermanentFailure,
  type CompletionInput,
  type CompletionResult,
  type ProgressMap,
  type ReviewInput,
  type ReviewResult,
} from './progressApi'
import { browserTimeZone, localDate } from './streak'

export const progressKey = (userId: string | undefined) => ['progress', userId] as const
export const reviewSummaryKey = (userId: string | undefined) => ['review-summary', userId] as const

/** Due / learned counts for Home. Refetched on focus so the count is right on a new day. */
export function useReviewSummary() {
  const { progress } = useServices()
  const userId = useSession().session?.user.id
  return useQuery({
    queryKey: reviewSummaryKey(userId),
    queryFn: () => progress.getReviewSummary(browserTimeZone()),
    enabled: Boolean(userId),
    staleTime: 1000 * 60,
  })
}

export function useProgress() {
  const { progress } = useServices()
  const userId = useSession().session?.user.id
  return useQuery({
    queryKey: progressKey(userId),
    queryFn: () => progress.getProgress(),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5,
  })
}

export type SaveOutcome =
  | { status: 'saved'; result: CompletionResult }
  /** Couldn't reach the server; kept locally and retried on reconnect / next load. */
  | { status: 'queued' }

/** Saves a finished lesson. Never loses a result: it is queued before the request goes out. */
export function useCompleteLesson() {
  const { progress, storage } = useServices()
  const userId = useSession().session?.user.id
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (run: { lessonId: number; score: number }): Promise<SaveOutcome> => {
      if (!userId) throw new Error('Not signed in')
      const queue = createCompletionQueue(storage, userId)
      const entry: CompletionInput = {
        completionId: crypto.randomUUID(),
        lessonId: run.lessonId,
        score: run.score,
        timeZone: browserTimeZone(),
      }
      queue.add(entry)
      try {
        const result = await progress.completeLesson(entry)
        queue.remove(entry.completionId)
        return { status: 'saved', result }
      } catch (error) {
        if (!isPermanentFailure(error)) return { status: 'queued' }
        queue.remove(entry.completionId) // retrying would fail the same way
        throw error
      }
    },
    onSuccess: (outcome, run) => {
      if (outcome.status === 'saved') applyResult(queryClient, userId, run.lessonId, outcome.result)
    },
  })
}

export type ReviewSaveOutcome = { status: 'saved'; result: ReviewResult } | { status: 'queued' }

/** Saves a finished review session, with the same queue-first guarantee as lessons. */
export function useCompleteReview() {
  const { progress, storage } = useServices()
  const userId = useSession().session?.user.id
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (results: ReviewInput['results']): Promise<ReviewSaveOutcome> => {
      if (!userId) throw new Error('Not signed in')
      const queue = createReviewQueue(storage, userId)
      const entry: ReviewInput = {
        reviewId: crypto.randomUUID(),
        results,
        timeZone: browserTimeZone(),
      }
      queue.add(entry)
      try {
        const result = await progress.completeReview(entry)
        queue.remove(entry.reviewId)
        return { status: 'saved', result }
      } catch (error) {
        if (!isPermanentFailure(error)) return { status: 'queued' }
        queue.remove(entry.reviewId)
        throw error
      }
    },
    onSuccess: (outcome) => {
      if (outcome.status === 'saved') {
        queryClient.setQueryData<Profile>(
          profileKey(userId),
          (p) =>
            p && {
              ...p,
              xp: outcome.result.totalXp,
              streak_count: outcome.result.streak,
              last_active_date: localDate(),
            },
        )
        void queryClient.invalidateQueries({ queryKey: profileKey(userId) })
      }
      // Queued or saved, these items are no longer due from the learner's point of view.
      void queryClient.invalidateQueries({ queryKey: reviewSummaryKey(userId) })
    },
  })
}

/** Show the new XP/streak/unlock immediately, then refetch to be exact. */
function applyResult(
  queryClient: QueryClient,
  userId: string | undefined,
  lessonId: number,
  result: CompletionResult,
) {
  queryClient.setQueryData<Profile>(
    profileKey(userId),
    (p) =>
      p && { ...p, xp: result.totalXp, streak_count: result.streak, last_active_date: localDate() },
  )
  queryClient.setQueryData<ProgressMap>(progressKey(userId), (m) =>
    new Map(m ?? []).set(lessonId, result.bestScore),
  )
  void queryClient.invalidateQueries({ queryKey: progressKey(userId) })
  void queryClient.invalidateQueries({ queryKey: profileKey(userId) })
  // A finished lesson schedules its items for review.
  void queryClient.invalidateQueries({ queryKey: reviewSummaryKey(userId) })
}

const flushing = new Set<string>()

/**
 * Sends each queued entry in order. Stops at the first retryable failure (still
 * offline); drops entries the server rejects for good. Returns whether any synced.
 */
async function flushQueue<T>(
  queue: { list(): T[]; remove(id: string): void },
  idOf: (entry: T) => string,
  send: (entry: T) => Promise<unknown>,
  isActive: () => boolean,
): Promise<boolean> {
  let synced = false
  for (const entry of queue.list()) {
    if (!isActive()) break
    try {
      await send(entry)
      queue.remove(idOf(entry))
      synced = true
    } catch (error) {
      if (!isPermanentFailure(error)) break // still offline: try again later
      queue.remove(idOf(entry))
    }
  }
  return synced
}

/** Sends queued lesson and review results on app load and whenever the browser is back online. */
export function useCompletionSync() {
  const { progress, storage } = useServices()
  const userId = useSession().session?.user.id
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!userId) return
    const lessons = createCompletionQueue(storage, userId)
    const reviews = createReviewQueue(storage, userId)
    let active = true
    const isActive = () => active

    const flush = async () => {
      if (flushing.has(userId)) return
      if (lessons.list().length === 0 && reviews.list().length === 0) return
      flushing.add(userId)
      let synced = false
      try {
        // Lessons first: a review may cover items a queued lesson schedules.
        synced = await flushQueue(lessons, (e) => e.completionId, progress.completeLesson, isActive)
        synced =
          (await flushQueue(reviews, (e) => e.reviewId, progress.completeReview, isActive)) ||
          synced
      } finally {
        flushing.delete(userId)
      }
      if (synced) {
        void queryClient.invalidateQueries({ queryKey: progressKey(userId) })
        void queryClient.invalidateQueries({ queryKey: profileKey(userId) })
        void queryClient.invalidateQueries({ queryKey: reviewSummaryKey(userId) })
      }
    }

    const onOnline = () => void flush()
    void flush()
    window.addEventListener('online', onOnline)
    return () => {
      active = false
      window.removeEventListener('online', onOnline)
    }
  }, [userId, storage, progress, queryClient])
}

export function CompletionSync() {
  useCompletionSync()
  return null
}
