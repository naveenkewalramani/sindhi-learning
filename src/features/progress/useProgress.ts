import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useServices, useSession } from '../../app/services'
import type { Profile } from '../profile/profileApi'
import { profileKey } from '../profile/useProfile'
import { createCompletionQueue } from './completionQueue'
import {
  isPermanentFailure,
  type CompletionInput,
  type CompletionResult,
  type ProgressMap,
} from './progressApi'
import { browserTimeZone, localDate } from './streak'

export const progressKey = (userId: string | undefined) => ['progress', userId] as const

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
}

const flushing = new Set<string>()

/** Sends queued lesson results on app load and whenever the browser comes back online. */
export function useCompletionSync() {
  const { progress, storage } = useServices()
  const userId = useSession().session?.user.id
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!userId) return
    const queue = createCompletionQueue(storage, userId)
    let active = true

    const flush = async () => {
      if (flushing.has(userId) || queue.list().length === 0) return
      flushing.add(userId)
      let synced = false
      try {
        for (const entry of queue.list()) {
          if (!active) break
          try {
            await progress.completeLesson(entry)
            queue.remove(entry.completionId)
            synced = true
          } catch (error) {
            if (!isPermanentFailure(error)) break // still offline: try again later
            queue.remove(entry.completionId)
          }
        }
      } finally {
        flushing.delete(userId)
      }
      if (synced) {
        void queryClient.invalidateQueries({ queryKey: progressKey(userId) })
        void queryClient.invalidateQueries({ queryKey: profileKey(userId) })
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
