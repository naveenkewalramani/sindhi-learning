import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'

/** Best score (0–100) per completed lesson id. */
export type ProgressMap = ReadonlyMap<number, number>

export interface CompletionInput {
  /** Generated once per lesson run; makes retries idempotent on the server. */
  completionId: string
  lessonId: number
  score: number
  /** IANA zone, so streak days follow the learner's calendar. */
  timeZone: string
}

export interface CompletionResult {
  xpEarned: number
  totalXp: number
  streak: number
  firstCompletion: boolean
  bestScore: number
}

export interface ReviewInput {
  /** Generated once per review session; makes retries idempotent on the server. */
  reviewId: string
  results: { kind: 'letter' | 'word' | 'sentence'; id: number; correct: boolean }[]
  timeZone: string
}

export interface ReviewResult {
  xpEarned: number
  totalXp: number
  streak: number
  reviewed: number
  correct: number
}

export interface ReviewSummary {
  due: number
  learned: number
  /** Next learner-calendar date with something due, if nothing is due today. */
  nextDueOn: string | null
}

interface CompletionPayload {
  xp_earned: number
  total_xp: number
  streak: number
  first_completion: boolean
  best_score: number
}

export function createProgressApi(client: SupabaseClient<Database>) {
  return {
    async getProgress(): Promise<ProgressMap> {
      // RLS limits this to the signed-in learner's rows.
      const { data, error } = await client.from('lesson_progress').select('lesson_id, best_score')
      if (error) throw error
      return new Map(data.map((row) => [row.lesson_id, row.best_score]))
    },

    async completeLesson(input: CompletionInput): Promise<CompletionResult> {
      const { data, error } = await client.rpc('complete_lesson', {
        p_completion_id: input.completionId,
        p_lesson_id: input.lessonId,
        p_score: input.score,
        p_tz: input.timeZone,
      })
      if (error) throw error
      const r = data as unknown as CompletionPayload
      return {
        xpEarned: r.xp_earned,
        totalXp: r.total_xp,
        streak: r.streak,
        firstCompletion: r.first_completion,
        bestScore: r.best_score,
      }
    },

    async getReviewSummary(timeZone: string): Promise<ReviewSummary> {
      const { data, error } = await client.rpc('review_summary', { p_tz: timeZone })
      if (error) throw error
      const r = data as unknown as { due: number; learned: number; next_due_on: string | null }
      return { due: r.due, learned: r.learned, nextDueOn: r.next_due_on }
    },

    async completeReview(input: ReviewInput): Promise<ReviewResult> {
      const { data, error } = await client.rpc('complete_review', {
        p_review_id: input.reviewId,
        p_results: input.results,
        p_tz: input.timeZone,
      })
      if (error) throw error
      const r = data as unknown as {
        xp_earned: number
        total_xp: number
        streak: number
        reviewed: number
        correct: number
      }
      return {
        xpEarned: r.xp_earned,
        totalXp: r.total_xp,
        streak: r.streak,
        reviewed: r.reviewed,
        correct: r.correct,
      }
    },
  }
}

export type ProgressApi = ReturnType<typeof createProgressApi>

/**
 * Errors the server will give again on every retry (bad input, unknown lesson or
 * review item, reused id). Anything else — offline, timeouts, expired session — is worth retrying.
 */
const PERMANENT_CODES = new Set(['22023', 'P0002', '23505'])

export function isPermanentFailure(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' && PERMANENT_CODES.has(code)
}
