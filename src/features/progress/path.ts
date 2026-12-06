import type { LessonSummary, UnitSummary } from '../lesson/lessonApi'
import type { ProgressMap } from './progressApi'

export type LessonStatus = 'done' | 'available' | 'locked'

export interface PathLesson extends LessonSummary {
  status: LessonStatus
  bestScore: number | null
  /** The one lesson the home path points the learner at. */
  isNext: boolean
}

export interface PathUnit extends Omit<UnitSummary, 'lessons'> {
  lessons: PathLesson[]
}

/**
 * Lessons unlock in course order: the first lesson is always open, and each later
 * lesson opens once the one before it is done. Done lessons stay open for practice.
 *
 * Judged per lesson rather than "everything up to the furthest completion", so a
 * lesson added to the course later still has to be done before what follows it
 * opens — but lessons already completed never re-lock.
 */
export function buildPath(course: readonly UnitSummary[], progress: ProgressMap): PathUnit[] {
  let previousDone = true // the very first lesson has no prerequisite
  let nextAssigned = false

  return course.map((unit) => ({
    ...unit,
    lessons: unit.lessons.map((lesson) => {
      const bestScore = progress.get(lesson.id) ?? null
      const status: LessonStatus =
        bestScore !== null ? 'done' : previousDone ? 'available' : 'locked'
      const isNext = status === 'available' && !nextAssigned
      if (isNext) nextAssigned = true
      previousDone = status === 'done'
      return { ...lesson, status, bestScore, isNext }
    }),
  }))
}

/** Status of a lesson on the path, or undefined if it is not in the course. */
export function lessonStatus(
  path: readonly PathUnit[],
  lessonId: number,
): LessonStatus | undefined {
  for (const unit of path) {
    const lesson = unit.lessons.find((l) => l.id === lessonId)
    if (lesson) return lesson.status
  }
  return undefined
}
