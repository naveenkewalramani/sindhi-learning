// complete_lesson, spaced review and RLS against hosted Supabase, as two real learners.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { LessonItem } from '../../src/engine'
import { createLessonApi } from '../../src/features/lesson/lessonApi'
import { createProgressApi } from '../../src/features/progress/progressApi'
import { makeReviewsDue, userClient } from '../hosted/admin'
import { hostedSuite, type SignedInUser } from '../hosted/users'

const suite = hostedSuite()
afterAll(() => suite.cleanup())

const TZ = 'UTC'
const itemId = (item: LessonItem) =>
  item.kind === 'letter' ? item.letter.id : item.kind === 'word' ? item.word.id : item.sentence.id
const tomorrowUtc = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)

let learner: SignedInUser
let other: SignedInUser
let lessonId: number
let lessonItemCount: number

beforeAll(async () => {
  learner = await suite.signedInUser()
  other = await suite.signedInUser()
  const lessons = createLessonApi(learner.client)
  const course = await lessons.getCourse()
  const first = course[0]?.lessons[0]
  if (!first) throw new Error('The hosted course has no lessons; run pnpm content:sync')
  lessonId = first.id
  lessonItemCount = (await lessons.getLesson(lessonId)).content.items.length
})

describe('finishing a lesson', () => {
  const completionId = crypto.randomUUID()

  it('awards XP and starts the streak', async () => {
    const result = await createProgressApi(learner.client).completeLesson({
      completionId,
      lessonId,
      score: 80,
      timeZone: TZ,
    })
    expect(result).toEqual({
      xpEarned: 18,
      totalXp: 18,
      streak: 1,
      firstCompletion: true,
      bestScore: 80,
    })
  })

  it('awards nothing more when the same result is sent again', async () => {
    const progress = createProgressApi(learner.client)
    const again = await progress.completeLesson({ completionId, lessonId, score: 80, timeZone: TZ })
    expect(again.totalXp).toBe(18)
    expect((await progress.getProgress()).get(lessonId)).toBe(80)
  })

  it('schedules the lesson items for review tomorrow', async () => {
    expect(await createProgressApi(learner.client).getReviewSummary(TZ)).toEqual({
      due: 0,
      learned: lessonItemCount,
      nextDueOn: tomorrowUtc(),
    })
  })
})

describe('reviewing', () => {
  const reviewId = crypto.randomUUID()

  it('returns due items once their day comes', async () => {
    expect(await makeReviewsDue(suite.admin, learner.id)).toBe(lessonItemCount)
    const review = await createLessonApi(learner.client).getReview(TZ)
    expect(review.items).toHaveLength(Math.min(lessonItemCount, 15))
  })

  it('moves items on and awards one XP per item right first time', async () => {
    const review = await createLessonApi(learner.client).getReview(TZ)
    const results = review.items.map((item, i) => ({
      kind: item.kind,
      id: itemId(item),
      correct: i !== 0,
    }))
    const progress = createProgressApi(learner.client)
    const result = await progress.completeReview({ reviewId, results, timeZone: TZ })
    expect(result).toMatchObject({
      reviewed: results.length,
      correct: results.length - 1,
      xpEarned: Math.max(results.length - 1, 1),
    })

    const retry = await progress.completeReview({ reviewId, results, timeZone: TZ })
    expect(retry.totalXp).toBe(result.totalXp)
  })

  it('leaves nothing due afterwards (when the whole lesson fit in one review)', async () => {
    const summary = await createProgressApi(learner.client).getReviewSummary(TZ)
    expect(summary.due).toBe(Math.max(lessonItemCount - 15, 0))
  })
})

describe('privacy', () => {
  it('another learner sees none of this learner’s progress or schedule', async () => {
    const [progress, schedule] = await Promise.all([
      other.client.from('lesson_progress').select('lesson_id'),
      other.client.from('review_items').select('id'),
    ])
    expect(progress.data).toEqual([])
    expect(schedule.data).toEqual([])
  })

  it('another learner cannot review this learner’s items', async () => {
    // Any item the learner has learned; the other learner has no schedule for it.
    const { content } = await createLessonApi(learner.client).getLesson(lessonId)
    const item = content.items[0]!
    await expect(
      createProgressApi(other.client).completeReview({
        reviewId: crypto.randomUUID(),
        results: [{ kind: item.kind, id: itemId(item), correct: true }],
        timeZone: TZ,
      }),
    ).rejects.toMatchObject({ code: 'P0002' })
  })

  it('signed-out visitors cannot read or write progress', async () => {
    const anon = userClient(suite.env)
    const summary = await anon.rpc('review_summary', { p_tz: TZ })
    expect(summary.error?.code).toBe('42501')
    const lesson = await anon.rpc('complete_lesson', {
      p_completion_id: crypto.randomUUID(),
      p_lesson_id: lessonId,
      p_score: 100,
      p_tz: TZ,
    })
    expect(lesson.error?.code).toBe('42501')
  })
})
