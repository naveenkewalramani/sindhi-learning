/** Calendar date (YYYY-MM-DD) in the browser's local time zone. */
export function localDate(at: Date = new Date()): string {
  const y = at.getFullYear()
  const m = String(at.getMonth() + 1).padStart(2, '0')
  const d = String(at.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function previousDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return localDate(new Date(y, m - 1, d - 1))
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

interface StreakFields {
  streak_count: number
  last_active_date: string | null
}

/**
 * The stored streak is only updated when a lesson is completed, so after a missed
 * day it is stale. A streak is alive if the learner practised today or yesterday.
 */
export function currentStreak(profile: StreakFields, today: string = localDate()): number {
  const last = profile.last_active_date
  if (!last) return 0
  return last >= previousDate(today) ? profile.streak_count : 0
}

export function practisedToday(profile: StreakFields, today: string = localDate()): boolean {
  return profile.last_active_date !== null && profile.last_active_date >= today
}
