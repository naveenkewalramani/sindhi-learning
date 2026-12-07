import { describe, expect, it } from 'vitest'
import { relativeDay } from './relativeDay'

describe('relativeDay', () => {
  it.each([
    ['2026-12-06', 'today', 'आज'],
    ['2026-12-07', 'tomorrow', 'कल'],
    ['2026-12-09', 'in 3 days', '3 दिन में'],
    ['2027-01-14', 'on 14 January', '14 जनवरी को'],
  ])('%s', (date, en, hi) => {
    expect(relativeDay(date, '2026-12-06', 'en')).toBe(en)
    expect(relativeDay(date, '2026-12-06', 'hi')).toBe(hi)
  })

  it('counts calendar days across a month boundary', () => {
    expect(relativeDay('2027-01-02', '2026-12-31', 'en')).toBe('in 2 days')
  })
})
