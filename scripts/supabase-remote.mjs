#!/usr/bin/env node
// Runs Supabase operations against the hosted project, using credentials from
// .env / .env.local. Secrets stay out of package.json and shell history.
//
//   node scripts/supabase-remote.mjs <migrate|types|test|seed|auth-push>
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'

for (const file of ['.env', '.env.local']) {
  if (existsSync(file)) process.loadEnvFile(file)
}

function need(name, where) {
  const value = process.env[name]
  if (!value) {
    console.error(`✖ ${name} is not set in .env.local. ${where}`)
    process.exit(1)
  }
  return value
}

const dbUrl = () =>
  need('SUPABASE_DB_URL', 'Dashboard → Connect → Session pooler connection string.')

function run(command, args, { capture = false } = {}) {
  const result = spawnSync(command, args, {
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  })
  if (result.status !== 0) {
    console.error(`✖ ${command} ${args.slice(0, 3).join(' ')} failed (exit ${result.status}).`)
    process.exit(result.status ?? 1)
  }
  return result.stdout ?? ''
}

const supabase = (args, options) => run('pnpm', ['exec', 'supabase', ...args], options)
const psql = (args, options) => run('psql', [dbUrl(), '-v', 'ON_ERROR_STOP=1', ...args], options)

const commands = {
  /** Applies only migrations not yet recorded in supabase_migrations.schema_migrations. */
  migrate() {
    console.log('▶ Applying pending migrations to hosted Supabase…')
    const extra = process.argv.slice(3)
    supabase(['db', 'push', `--remote=${dbUrl()}`, '--yes', ...extra])
    if (!extra.includes('--dry-run')) console.log('✔ Database schema is up to date.')
  },

  types() {
    const types = supabase(['gen', 'types', 'typescript', `--remote=${dbUrl()}`], { capture: true })
    writeFileSync('src/lib/database.types.ts', types)
    console.log('✔ Wrote src/lib/database.types.ts')
  },

  /** pgTAP tests: each file runs in a transaction that is rolled back. */
  test() {
    supabase(['test', 'db', `--remote=${dbUrl()}`])
  },

  /** One-time sample content. Skips if content exists, so re-running never duplicates rows. */
  seed() {
    const count = Number(
      psql(['-tAc', 'select count(*) from public.letters'], { capture: true }).trim(),
    )
    if (count > 0) {
      console.log(`↷ Skipped: hosted database already has content (${count} letters).`)
      return
    }
    psql(['--single-transaction', '-q', '-f', 'supabase/seed.sql'])
    console.log('✔ Sample content loaded.')
  },

  /** Pushes auth settings + email templates from supabase/config.jsonc. Shows a diff first. */
  'auth-push'() {
    need('SUPABASE_ACCESS_TOKEN', 'Supabase dashboard → Account → Access Tokens.')
    const ref = need('SUPABASE_PROJECT_REF', 'The <ref> in https://<ref>.supabase.co.')
    supabase(['config', 'push', `--remote=${ref}`, ...process.argv.slice(3)])
  },
}

const name = process.argv[2]
const command = commands[name]
if (!command) {
  console.error(`Usage: node scripts/supabase-remote.mjs <${Object.keys(commands).join('|')}>`)
  process.exit(1)
}
command()
