import { describe, expect, it } from 'vitest'
import type { UnitSummary } from '../lesson/lessonApi'
import { buildPath, lessonStatus } from './path'

const lesson = (id: number) => ({
  id,
  slug: `l${id}`,
  titleEn: `Lesson ${id}`,
  titleHi: `पाठ ${id}`,
  kind: 'vocab' as const,
})

const course: UnitSummary[] = [
  { id: 1, slug: 'u1', titleEn: 'U1', titleHi: 'U1', lessons: [lesson(1), lesson(2)] },
  { id: 2, slug: 'u2', titleEn: 'U2', titleHi: 'U2', lessons: [lesson(3), lesson(4)] },
]

const statuses = (progress: [number, number][]) =>
  buildPath(course, new Map(progress)).flatMap((u) => u.lessons.map((l) => l.status))

describe('buildPath', () => {
  it('opens only the first lesson for a new learner', () => {
    expect(statuses([])).toEqual(['available', 'locked', 'locked', 'locked'])
  })

  it('unlocks the next lesson, across unit boundaries', () => {
    expect(statuses([[1, 90]])).toEqual(['done', 'available', 'locked', 'locked'])
    expect(
      statuses([
        [1, 90],
        [2, 70],
      ]),
    ).toEqual(['done', 'done', 'available', 'locked'])
  })

  it('points at exactly one next lesson and carries best scores', () => {
    const path = buildPath(course, new Map([[1, 85]]))
    const lessons = path.flatMap((u) => u.lessons)
    expect(lessons.filter((l) => l.isNext).map((l) => l.id)).toEqual([2])
    expect(lessons[0]?.bestScore).toBe(85)
    expect(lessons[1]?.bestScore).toBeNull()
  })

  it('keeps finished lessons open when a new lesson is added before them', () => {
    // Lesson 2 was added to the course after the learner finished 3.
    expect(
      statuses([
        [1, 100],
        [3, 100],
      ]),
    ).toEqual(['done', 'available', 'done', 'available'])
  })

  it('has no next lesson once everything is done', () => {
    const all = buildPath(
      course,
      new Map([
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 1],
      ]),
    )
    expect(all.flatMap((u) => u.lessons).some((l) => l.isNext)).toBe(false)
  })
})

describe('lessonStatus', () => {
  it('finds a lesson by id, or undefined if it is not in the course', () => {
    const path = buildPath(course, new Map())
    expect(lessonStatus(path, 1)).toBe('available')
    expect(lessonStatus(path, 4)).toBe('locked')
    expect(lessonStatus(path, 99)).toBeUndefined()
  })
})
