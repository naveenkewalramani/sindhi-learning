import { indexCourse, lessonsInOrder, parseRef, sentenceText } from './model.ts'
import { resolveTip, type TipSegment } from './tips.ts'
import type { Course, LessonSpec, Phrase } from './types.ts'

/** One reviewable thing, flattened for display. */
export interface ReviewCard {
  /** e.g. "word:father" — what the reviewer's result refers to. */
  ref: string
  arabic: string
  devanagari: string
  roman: string
  meaning: string
  detail?: string
  note?: string
  verified: boolean
  /** Changes whenever the text changes, so an old answer is not applied to new text. */
  signature: string
}

export interface ReviewSection {
  title: string
  cards: ReviewCard[]
}

/** Course order: each item appears in the lesson that teaches it, then app phrases. */
export function reviewSections(course: Course, phrases: Phrase[]): ReviewSection[] {
  const index = indexCourse(course)
  const sections: ReviewSection[] = lessonsInOrder(course).map(({ unit, lesson }) => ({
    title: `${unit.en} · ${lesson.en}`,
    cards: [
      ...tipCards(lesson, index),
      ...lesson.items.flatMap((ref): ReviewCard[] => {
        const { kind, key } = parseRef(ref)
        if (kind === 'letter') {
          const l = index.letters.get(key)
          if (!l) return []
          return [card(ref, l, `sound: ${l.roman}`, `name: ${l.name}`, l.note, l.verified)]
        }
        if (kind === 'word') {
          const w = index.words.get(key)
          return w ? [card(ref, w, `${w.en} · ${w.hi}`, undefined, w.note, w.verified)] : []
        }
        const s = index.sentences.get(key)
        const text = s && sentenceText(s, index.words)
        return s && text
          ? [card(ref, text, `${s.en} · ${s.hi}`, undefined, s.note, s.verified)]
          : []
      }),
    ],
  }))
  sections.push({
    title: 'Sindhi on the app screens',
    cards: phrases.map((p) =>
      card(`phrase:${p.key}`, p, `${p.en} · ${p.hi}`, undefined, p.note, false),
    ),
  })
  return sections
}

/** A lesson's grammar tip: its Sindhi examples in every script, the tip text as meaning. */
function tipCards(lesson: LessonSpec, index: ReturnType<typeof indexCourse>): ReviewCard[] {
  if (!lesson.tip) return []
  let en: TipSegment[]
  let hi: TipSegment[]
  try {
    en = resolveTip(lesson.tip.en, index)
    hi = resolveTip(lesson.tip.hi, index)
  } catch {
    return [] // validateCourse reports unknown keys
  }
  const examples = en.flatMap((seg) => ('sindhi' in seg ? [seg.sindhi] : []))
  const join = (pick: (t: { arabic: string; devanagari: string; roman: string }) => string) =>
    examples.map(pick).join(' · ') || '—'
  const plain = (segs: TipSegment[]) =>
    segs.map((seg) => ('text' in seg ? seg.text : seg.sindhi.roman)).join('')
  return [
    card(
      `tip:${lesson.slug}`,
      {
        arabic: join((t) => t.arabic),
        devanagari: join((t) => t.devanagari),
        roman: join((t) => t.roman),
      },
      `Grammar tip: ${plain(en)}`,
      plain(hi),
      lesson.tip.note,
      false,
    ),
  ]
}

function card(
  ref: string,
  text: { arabic: string; devanagari: string; roman: string },
  meaning: string,
  detail: string | undefined,
  note: string | undefined,
  verified: boolean | undefined,
): ReviewCard {
  return {
    ref,
    arabic: text.arabic,
    devanagari: text.devanagari,
    roman: text.roman,
    meaning,
    detail,
    note,
    verified: verified === true,
    signature: hash([text.arabic, text.devanagari, text.roman, meaning, detail ?? ''].join('|')),
  }
}

/** FNV-1a, enough to notice that text changed. */
function hash(s: string): string {
  let h = 0x811c9dc5
  for (const ch of s.normalize('NFC')) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A self-contained page: works offline, from a file or an email attachment. */
export function renderReviewSheet(sections: ReviewSection[], generatedOn: string): string {
  const total = sections.reduce((n, s) => n + s.cards.length, 0)
  const body = sections
    .map(
      (section) => `
<section>
  <h2>${esc(section.title)}</h2>
  ${section.cards.map(renderCard).join('\n')}
</section>`,
    )
    .join('\n')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sindhi course review</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0 auto; max-width: 46rem; padding: 1rem;
         color: #1f2328; background: #f6f7f9; }
  header { position: sticky; top: 0; background: #f6f7f9; padding: .5rem 0; z-index: 1;
           border-bottom: 1px solid #e5e7eb; }
  h1 { font-size: 1.3rem; margin: .2rem 0; }
  h2 { font-size: 1rem; margin: 2rem 0 .5rem; color: #57606a; }
  .intro { font-size: .95rem; line-height: 1.45; }
  .card { background: #fff; border: 2px solid #e5e7eb; border-radius: 12px; padding: 1rem;
          margin: .6rem 0; }
  .card[data-verdict="ok"] { border-color: #2da44e; }
  .card[data-verdict="fix"] { border-color: #cf222e; }
  .ar { font-family: 'Noto Naskh Arabic', 'Geeza Pro', serif; font-size: 2.2rem; line-height: 1.6; }
  .de { font-size: 1.4rem; }
  .ro { font-style: italic; color: #57606a; }
  .meaning { margin-top: .3rem; }
  .detail { color: #57606a; font-size: .9rem; }
  .note { background: #fff8c5; border-radius: 8px; padding: .5rem .7rem; margin-top: .6rem;
          font-size: .95rem; }
  .badge { font-size: .8rem; color: #1a7f37; }
  .changed { font-size: .8rem; color: #9a6700; }
  .actions { display: flex; gap: .5rem; margin-top: .8rem; flex-wrap: wrap; }
  button { font: inherit; padding: .6rem 1rem; border-radius: 10px; border: 1px solid #d0d7de;
           background: #fff; cursor: pointer; }
  button[aria-pressed="true"].ok { background: #2da44e; color: #fff; border-color: #2da44e; }
  button[aria-pressed="true"].fix { background: #cf222e; color: #fff; border-color: #cf222e; }
  textarea { width: 100%; box-sizing: border-box; font: inherit; margin-top: .6rem;
             border-radius: 8px; border: 1px solid #d0d7de; padding: .5rem; }
  .comment[hidden] { display: none; }
  #results { min-height: 8rem; }
  .toolbar { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
</style>
</head>
<body>
<header>
  <h1>Sindhi course review</h1>
  <div class="toolbar">
    <strong><span id="done">0</span> / ${total} checked</strong>
    <button type="button" id="copy">Copy results</button>
    <label><input type="checkbox" id="unchecked"> Show only unchecked</label>
  </div>
</header>
<p class="intro">
  Self-review. For each card, compare the Sindhi and Devanagari spellings with your
  references, and check the pronunciation hint and the meaning.
  Press <b>✓ Correct</b> if everything is right, or <b>✗ Needs a fix</b> and write the
  correction. Yellow boxes are open questions. Your answers are saved on this device,
  so you can stop and continue later. When finished, press <b>Copy results</b> and
  apply the fixes in course.ts.<br>
  <span lang="hi">हर कार्ड जाँचें: सिंधी लिपि, देवनागरी, उच्चारण और अर्थ। सही हो तो ✓, गलत हो तो ✗ दबाकर सुधार लिखें।</span>
</p>
${body}
<section>
  <h2>Results</h2>
  <textarea id="results" readonly aria-label="Fixes to apply"></textarea>
</section>
<p class="detail">Generated ${esc(generatedOn)}</p>
<script>
(() => {
  const STORE = 'sindhi-course-review-v1'
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') } catch {}
  const cards = [...document.querySelectorAll('.card')]
  const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)) } catch {} }

  function paint(card) {
    const entry = saved[card.dataset.ref]
    const verdict = entry && entry.sig === card.dataset.sig ? entry.verdict : ''
    card.dataset.verdict = verdict
    card.querySelector('.ok').setAttribute('aria-pressed', String(verdict === 'ok'))
    card.querySelector('.fix').setAttribute('aria-pressed', String(verdict === 'fix'))
    card.querySelector('.comment').hidden = verdict !== 'fix'
    card.querySelector('.changed').hidden = !(entry && entry.sig !== card.dataset.sig)
  }

  function refresh() {
    const lines = { ok: [], fix: [], open: [] }
    for (const card of cards) {
      const entry = saved[card.dataset.ref]
      const verdict = entry && entry.sig === card.dataset.sig ? entry.verdict : ''
      if (verdict === 'ok') lines.ok.push(card.dataset.ref)
      else if (verdict === 'fix') lines.fix.push(card.dataset.ref + ' — ' + (entry.comment || '(no comment)'))
      else lines.open.push(card.dataset.ref)
      card.hidden = document.getElementById('unchecked').checked && verdict !== ''
    }
    document.getElementById('done').textContent = lines.ok.length + lines.fix.length
    document.getElementById('results').value = [
      'Sindhi course review — ${esc(generatedOn)}',
      '',
      'NEEDS A FIX (' + lines.fix.length + '):',
      ...lines.fix,
      '',
      'CORRECT (' + lines.ok.length + '): ' + lines.ok.join(', '),
      '',
      'NOT CHECKED YET (' + lines.open.length + '): ' + lines.open.join(', '),
    ].join('\\n')
  }

  for (const card of cards) {
    const ref = card.dataset.ref
    const set = (verdict) => {
      const prev = saved[ref] || {}
      saved[ref] = { sig: card.dataset.sig, verdict, comment: prev.sig === card.dataset.sig ? prev.comment || '' : '' }
      card.querySelector('textarea').value = saved[ref].comment
      persist(); paint(card); refresh()
    }
    card.querySelector('.ok').addEventListener('click', () => set('ok'))
    card.querySelector('.fix').addEventListener('click', () => {
      set('fix'); card.querySelector('textarea').focus()
    })
    const area = card.querySelector('textarea')
    if (saved[ref] && saved[ref].sig === card.dataset.sig) area.value = saved[ref].comment || ''
    area.addEventListener('input', () => {
      if (saved[ref]) { saved[ref].comment = area.value; persist(); refresh() }
    })
    paint(card)
  }

  document.getElementById('unchecked').addEventListener('change', refresh)
  document.getElementById('copy').addEventListener('click', async () => {
    const box = document.getElementById('results')
    try { await navigator.clipboard.writeText(box.value); alert('Copied. Paste it into a message.') }
    catch { box.scrollIntoView(); box.select(); alert('Select the text in the Results box and copy it.') }
  })
  refresh()
})()
</script>
</body>
</html>
`
}

function renderCard(c: ReviewCard): string {
  return `  <article class="card" data-ref="${esc(c.ref)}" data-sig="${esc(c.signature)}">
    ${c.verified ? '<div class="badge">✓ Already verified</div>' : ''}
    <div class="changed" hidden>Changed since your last answer, please check again</div>
    <div class="ar" dir="rtl" lang="sd">${esc(c.arabic)}</div>
    <div class="de" lang="sd-Deva">${esc(c.devanagari)}</div>
    <div class="ro">${esc(c.roman)}</div>
    <div class="meaning">${esc(c.meaning)}</div>
    ${c.detail ? `<div class="detail">${esc(c.detail)}</div>` : ''}
    ${c.note ? `<div class="note">❓ ${esc(c.note)}</div>` : ''}
    <div class="actions">
      <button type="button" class="ok" aria-pressed="false">✓ Correct</button>
      <button type="button" class="fix" aria-pressed="false">✗ Needs a fix</button>
    </div>
    <div class="comment" hidden>
      <textarea rows="2" aria-label="Correction for ${esc(c.ref)}" placeholder="What should it be?"></textarea>
    </div>
    <div class="detail">${esc(c.ref)}</div>
  </article>`
}
