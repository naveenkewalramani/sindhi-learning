import { describe, expect, it } from 'vitest'
import { currentStreak, localDate, practisedToday, previousDate } from './streak'

describe('dates', () => {
  it('formats the local calendar date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('steps back across month and year boundaries', () => {
    expect(previousDate('2026-03-01')).toBe('2026-02-28')
    expect(previousDate('2024-03-01')).toBe('2024-02-29')
    expect(previousDate('2026-01-01')).toBe('2025-12-31')
  })
})

describe('currentStreak', () => {
  const today = '2026-12-06'

  it('is 0 for a learner who has never practised', () => {
    expect(currentStreak({ streak_count: 0, last_active_date: null }, today)).toBe(0)
  })

  it('stays alive through today and yesterday', () => {
    expect(currentStreak({ streak_count: 4, last_active_date: today }, today)).toBe(4)
    expect(currentStreak({ streak_count: 4, last_active_date: '2026-12-05' }, today)).toBe(4)
  })

  it('shows 0 after a missed day, even though the stored count is stale', () => {
    expect(currentStreak({ streak_count: 4, last_active_date: '2026-12-04' }, today)).toBe(0)
  })
})

describe('practisedToday', () => {
  it('is true only once a lesson was finished today', () => {
    const today = '2026-12-06'
    expect(practisedToday({ streak_count: 1, last_active_date: today }, today)).toBe(true)
    expect(practisedToday({ streak_count: 1, last_active_date: '2026-12-05' }, today)).toBe(false)
    expect(practisedToday({ streak_count: 0, last_active_date: null }, today)).toBe(false)
  })
})
