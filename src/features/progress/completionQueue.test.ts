import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/renderApp'
import { createCompletionQueue } from './completionQueue'
import { isPermanentFailure } from './progressApi'

const entry = (n: number) => ({
  completionId: `id-${n}`,
  lessonId: n,
  score: 90,
  timeZone: 'Asia/Kolkata',
})

describe('completion queue', () => {
  it('persists entries until removed', () => {
    const store = memoryStore()
    const queue = createCompletionQueue(store, 'user-1')
    queue.add(entry(1))
    queue.add(entry(2))
    // A fresh queue over the same store (e.g. after a reload) sees them.
    expect(createCompletionQueue(store, 'user-1').list()).toEqual([entry(1), entry(2)])

    queue.remove('id-1')
    expect(queue.list()).toEqual([entry(2)])
    queue.remove('id-2')
    expect(store.getItem('sindhi.pendingCompletions.user-1')).toBeNull()
  })

  it('keeps learners on a shared browser apart', () => {
    const store = memoryStore()
    createCompletionQueue(store, 'asha').add(entry(1))
    expect(createCompletionQueue(store, 'ravi').list()).toEqual([])
  })

  it('does not duplicate an entry added twice', () => {
    const queue = createCompletionQueue(memoryStore(), 'u')
    queue.add(entry(1))
    queue.add(entry(1))
    expect(queue.list()).toHaveLength(1)
  })

  it('recovers from corrupt storage instead of throwing', () => {
    const store = memoryStore({ 'sindhi.pendingCompletions.u': '{not json' })
    const queue = createCompletionQueue(store, 'u')
    expect(queue.list()).toEqual([])
    queue.add(entry(1))
    expect(queue.list()).toEqual([entry(1)])
  })

  it('survives storage that refuses writes', () => {
    const queue = createCompletionQueue(
      {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError')
        },
        removeItem: () => {},
      },
      'u',
    )
    expect(() => queue.add(entry(1))).not.toThrow()
  })
})

describe('isPermanentFailure', () => {
  it('drops only errors that would repeat on every retry', () => {
    expect(isPermanentFailure({ code: '22023' })).toBe(true) // bad score
    expect(isPermanentFailure({ code: 'P0002' })).toBe(true) // unknown lesson
    expect(isPermanentFailure({ code: '23505' })).toBe(true) // reused id
    expect(isPermanentFailure({ code: 'PGRST301' })).toBe(false) // expired session
    expect(isPermanentFailure({ code: '', message: 'Failed to fetch' })).toBe(false) // offline
    expect(isPermanentFailure(new TypeError('Failed to fetch'))).toBe(false)
  })
})
