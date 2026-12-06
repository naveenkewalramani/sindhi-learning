import type { CompletionInput, ReviewInput } from './progressApi'

/** Minimal Storage surface, so tests can pass an in-memory map. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const MAX_ENTRIES = 50

/**
 * Results waiting to reach the server, persisted in localStorage per learner
 * (spec §3: save failure → persist, retry on next load / reconnect).
 *
 * An entry is added *before* the first request and removed once the server has
 * answered, so a result is never lost if the tab closes mid-request. Replays are
 * safe because the server de-duplicates by the entry's id.
 */
function createPendingQueue<T>(store: KeyValueStore, key: string, idOf: (entry: T) => string) {
  const read = (): T[] => {
    try {
      const parsed: unknown = JSON.parse(store.getItem(key) ?? '[]')
      return Array.isArray(parsed) ? (parsed as T[]) : []
    } catch {
      return [] // corrupt entry: start over rather than break saving
    }
  }

  const write = (entries: T[]) => {
    try {
      if (entries.length === 0) store.removeItem(key)
      else store.setItem(key, JSON.stringify(entries.slice(-MAX_ENTRIES)))
    } catch {
      // Storage full or disabled (private mode): the live request still runs.
    }
  }

  return {
    list: read,
    add(entry: T) {
      write([...read().filter((e) => idOf(e) !== idOf(entry)), entry])
    },
    remove(id: string) {
      write(read().filter((e) => idOf(e) !== id))
    },
  }
}

/** Finished lessons not yet saved. */
export function createCompletionQueue(store: KeyValueStore, userId: string) {
  return createPendingQueue<CompletionInput>(
    store,
    `sindhi.pendingCompletions.${userId}`,
    (e) => e.completionId,
  )
}

/** Finished review sessions not yet saved. */
export function createReviewQueue(store: KeyValueStore, userId: string) {
  return createPendingQueue<ReviewInput>(
    store,
    `sindhi.pendingReviews.${userId}`,
    (e) => e.reviewId,
  )
}

export type CompletionQueue = ReturnType<typeof createCompletionQueue>
