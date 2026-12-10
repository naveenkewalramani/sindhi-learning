import { adminClient, sweepTestUsers } from '../hosted/admin'
import { requireHostedTestEnv } from '../hosted/env'

/** Fails fast without opt-in or keys, then clears test users left by crashed runs. */
export default async function setup() {
  const env = requireHostedTestEnv(process.env)
  const removed = await sweepTestUsers(adminClient(env), env)
  if (removed > 0) console.info(`Removed ${removed} stale test user(s)`)
}
