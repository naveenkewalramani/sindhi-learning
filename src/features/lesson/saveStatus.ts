import type { SaveStatus } from './LessonPlayer'

type Outcome =
  { status: 'saved'; result: { xpEarned: number; streak: number } } | { status: 'queued' }

/** Maps a lesson- or review-save mutation to what the end screen shows. */
export function toSaveStatus(m: {
  isPending: boolean
  isError: boolean
  data: Outcome | undefined
}): SaveStatus | undefined {
  if (m.isPending) return { state: 'saving' }
  if (m.isError) return { state: 'failed' }
  if (!m.data) return undefined
  return m.data.status === 'saved'
    ? { state: 'saved', xpEarned: m.data.result.xpEarned, streak: m.data.result.streak }
    : { state: 'queued' }
}
