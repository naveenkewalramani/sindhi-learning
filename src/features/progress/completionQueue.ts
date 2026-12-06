import type { CompletionInput } from './progressApi'

/** Minimal Storage surface, so tests can pass an in-memory map. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const MAX_ENTRIES = 50

/**
 * Lesson results waiting to reach the server, persisted in localStorage per learner
 * (spec §3: complete_lesson failure → persist, retry on next load / reconnect).
 *
 * An entry is added *before* the first request and removed once the server has
 * answered, so a result is never lost if the tab closes mid-request. Replays are
 * safe because the server de-duplicates by completionId.
 */
export function createCompletionQueue(store: KeyValueStore, userId: string) {
  const key = `sindhi.pendingCompletions.${userId}`

  const read = (): CompletionInput[] => {
    try {
      const parsed: unknown = JSON.parse(store.getItem(key) ?? '[]')
      return Array.isArray(parsed) ? (parsed as CompletionInput[]) : []
    } catch {
      return [] // corrupt entry: start over rather than break lesson completion
    }
  }

  const write = (entries: CompletionInput[]) => {
    try {
      if (entries.length === 0) store.removeItem(key)
      else store.setItem(key, JSON.stringify(entries.slice(-MAX_ENTRIES)))
    } catch {
      // Storage full or disabled (private mode): the live request still runs.
    }
  }

  return {
    list: read,
    add(entry: CompletionInput) {
      write([...read().filter((e) => e.completionId !== entry.completionId), entry])
    },
    remove(completionId: string) {
      write(read().filter((e) => e.completionId !== completionId))
    },
  }
}

export type CompletionQueue = ReturnType<typeof createCompletionQueue>
