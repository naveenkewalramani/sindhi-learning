// Course content commands. Content lives in src/content/course.ts.
//
//   node scripts/content.ts check             validate only
//   node scripts/content.ts sync [--dry-run]  validate, then make hosted content match
//   node scripts/content.ts review            write out/content-review.html for reviewers
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { course } from '../src/content/course.ts'
import { toSyncPayload } from '../src/content/payload.ts'
import { PHRASES } from '../src/content/phrases.ts'
import { renderReviewSheet, reviewSections } from '../src/content/reviewSheet.ts'
import { validateCourse } from '../src/content/validate.ts'

function check(): void {
  const problems = validateCourse(course)
  if (problems.length) {
    console.error(`✖ Course has ${problems.length} problem(s):`)
    for (const p of problems) console.error(`  - ${p}`)
    process.exit(1)
  }
  const lessons = course.units.reduce((n, u) => n + u.lessons.length, 0)
  const items = course.letters.length + course.words.length + course.sentences.length
  const verified = [...course.letters, ...course.words, ...course.sentences].filter(
    (i) => i.verified,
  ).length
  console.log(
    `✔ Course is valid: ${course.units.length} units, ${lessons} lessons, ` +
      `${items} items (${verified} verified by a native speaker).`,
  )
}

function sync(dryRun: boolean): void {
  check()
  for (const file of ['.env', '.env.local']) if (existsSync(file)) process.loadEnvFile(file)
  const dbUrl = process.env.SUPABASE_DB_URL
  if (!dbUrl) {
    console.error('✖ SUPABASE_DB_URL is not set in .env.local.')
    process.exit(1)
  }
  console.log(
    dryRun ? '▶ Dry run against hosted Supabase…' : '▶ Syncing content to hosted Supabase…',
  )
  // The JSON travels as a psql variable (quoted by psql via :'content'), never through a shell.
  const result = spawnSync(
    'psql',
    [
      dbUrl,
      '-X',
      '-v',
      'ON_ERROR_STOP=1',
      '-v',
      `content=${JSON.stringify(toSyncPayload(course))}`,
      '-v',
      `dry_run=${dryRun}`,
      '-f',
      'supabase/content/sync.sql',
    ],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) {
    console.error('✖ Sync failed; nothing was changed (the whole sync is one transaction).')
    process.exit(result.status ?? 1)
  }
}

function review(): void {
  const out = 'out/content-review.html'
  mkdirSync('out', { recursive: true })
  const today = new Date().toISOString().slice(0, 10)
  writeFileSync(out, renderReviewSheet(reviewSections(course, PHRASES), today))
  console.log(`✔ Wrote ${out}. Open it in a browser, or send the file to a reviewer.`)
}

const [command, ...flags] = process.argv.slice(2)
if (command === 'check') check()
else if (command === 'sync') sync(flags.includes('--dry-run'))
else if (command === 'review') review()
else {
  console.error('Usage: node scripts/content.ts <check|sync [--dry-run]|review>')
  process.exit(1)
}
