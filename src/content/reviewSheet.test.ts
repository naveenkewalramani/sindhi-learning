import { describe, expect, it } from 'vitest'
import { tinyCourse } from './fixtures'
import { renderReviewSheet, reviewSections } from './reviewSheet'

describe('review sheet', () => {
  const phrases = [
    { key: 'hi', arabic: 'سلام', devanagari: 'सलाम', roman: 'salām', en: 'Hi', hi: 'नमस्ते' },
  ]

  it('lists every item in the lesson that teaches it, then app phrases', () => {
    const sections = reviewSections(tinyCourse(), phrases)
    expect(sections.map((s) => s.title)).toEqual([
      'Alphabet · Letters 1',
      'Alphabet · Letters 2',
      'Words · Basics',
      'Sindhi on the app screens',
    ])
    expect(sections[2]?.cards.map((c) => c.ref)).toContain('sentence:this-q')
    expect(sections[2]?.cards.find((c) => c.ref === 'sentence:this-q')?.arabic).toBe('هي بابا؟')
  })

  it('changes the signature when the text changes, so old answers are not reused', () => {
    const before = reviewSections(tinyCourse(), [])[2]?.cards[0]?.signature
    const course = tinyCourse()
    course.words[0]!.arabic = 'بابو'
    const after = reviewSections(course, [])[2]?.cards[0]?.signature
    expect(after).not.toBe(before)
  })

  it('escapes text and shows notes and verified badges', () => {
    const course = tinyCourse()
    course.words[0]!.note = 'Is <this> right?'
    course.words[1]!.verified = true
    const html = renderReviewSheet(reviewSections(course, phrases), '2026-12-07')
    expect(html).toContain('Is &lt;this&gt; right?')
    expect(html).not.toContain('<this>')
    expect(html).toContain('✓ Already verified')
    expect(html).toContain('data-ref="phrase:hi"')
  })
})

describe('review sheet in a browser', () => {
  function open(html: string) {
    document.documentElement.innerHTML = html.replace(/^<!doctype html>/i, '')
    const script = document.querySelector('script')?.textContent ?? ''
    new Function(script)()
    const card = (ref: string) => document.querySelector<HTMLElement>(`[data-ref="${ref}"]`)!
    const results = () => document.querySelector<HTMLTextAreaElement>('#results')!.value
    return { card, results, done: () => document.querySelector('#done')?.textContent }
  }

  it('records answers, counts them, and remembers them on reload', () => {
    localStorage.clear()
    const html = renderReviewSheet(reviewSections(tinyCourse(), []), '2026-12-07')
    let sheet = open(html)

    sheet.card('word:father').querySelector<HTMLButtonElement>('.ok')!.click()
    const fix = sheet.card('word:i')
    fix.querySelector<HTMLButtonElement>('.fix')!.click()
    const comment = fix.querySelector('textarea')!
    comment.value = 'spell it ماں'
    comment.dispatchEvent(new Event('input'))

    expect(sheet.done()).toBe('2')
    expect(sheet.results()).toContain('word:i — spell it ماں')
    expect(sheet.results()).toMatch(/CORRECT \(1\): word:father/)

    sheet = open(html)
    expect(sheet.card('word:father').dataset.verdict).toBe('ok')
    expect(sheet.card('word:i').querySelector('textarea')!.value).toBe('spell it ماں')
  })

  it('drops an old answer when the text changed since', () => {
    localStorage.clear()
    const before = open(renderReviewSheet(reviewSections(tinyCourse(), []), 'x'))
    before.card('word:father').querySelector<HTMLButtonElement>('.ok')!.click()

    const course = tinyCourse()
    course.words[0]!.arabic = 'بابو'
    const after = open(renderReviewSheet(reviewSections(course, []), 'x'))
    expect(after.card('word:father').dataset.verdict).toBe('')
    expect(after.card('word:father').querySelector<HTMLElement>('.changed')!.hidden).toBe(false)
    expect(after.done()).toBe('0')
  })
})
