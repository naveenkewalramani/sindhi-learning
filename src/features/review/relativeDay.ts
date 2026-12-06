import type { SupportLang } from '../../lib/sindhi'

const DAY_MS = 24 * 60 * 60 * 1000
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`)

/** "tomorrow", "in 3 days", or "14 January" for a YYYY-MM-DD date relative to today. */
export function relativeDay(date: string, today: string, lang: SupportLang): string {
  const days = Math.round((toUtc(date) - toUtc(today)) / DAY_MS)
  if (days <= 0) return lang === 'hi' ? 'आज' : 'today'
  if (days === 1) return lang === 'hi' ? 'कल' : 'tomorrow'
  if (days < 7) return lang === 'hi' ? `${days} दिन में` : `in ${days} days`
  const formatted = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(toUtc(date))
  return lang === 'hi' ? `${formatted} को` : `on ${formatted}`
}
