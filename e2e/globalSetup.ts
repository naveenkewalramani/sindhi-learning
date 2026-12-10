import { adminClient, sweepTestUsers } from '../tests/hosted/admin'
import { requireHostedTestEnv } from '../tests/hosted/env'

/** When hosted specs are enabled: check keys up front and clear users left by crashed runs. */
export default async function setup() {
  if (process.env.E2E_ALLOW_HOSTED !== '1') return
  const env = requireHostedTestEnv(process.env)
  const removed = await sweepTestUsers(adminClient(env), env)
  if (removed > 0) console.info(`Removed ${removed} stale test user(s)`)
}
