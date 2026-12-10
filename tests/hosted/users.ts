// Per-file test users for hosted suites: created on demand, always deleted afterwards.
import { createAuthApi } from '../../src/features/auth/authApi'
import {
  adminClient,
  createConfirmedUser,
  deleteTestUser,
  userClient,
  type Client,
  type TestUser,
} from './admin'
import { requireHostedTestEnv, type HostedTestEnv } from './env'

export interface SignedInUser extends TestUser {
  client: Client
}

export function hostedSuite(raw: Record<string, string | undefined> = process.env) {
  const env: HostedTestEnv = requireHostedTestEnv(raw)
  const admin = adminClient(env)
  const created: TestUser[] = []

  return {
    env,
    admin,
    /** Remember a user made elsewhere (e.g. by sign-up) so cleanup deletes it. */
    track<T extends TestUser>(user: T): T {
      created.push(user)
      return user
    },
    async confirmedUser(): Promise<TestUser> {
      return this.track(await createConfirmedUser(admin, env))
    },
    /** A confirmed user signed in on its own client. */
    async signedInUser(): Promise<SignedInUser> {
      const user = await this.confirmedUser()
      const client = userClient(env)
      const result = await createAuthApi(client).signIn(user.email, user.password)
      if (result.status !== 'signed-in')
        throw new Error(`Sign-in failed: ${JSON.stringify(result)}`)
      return { ...user, client }
    },
    async cleanup() {
      const users = created.splice(0)
      const failures = (
        await Promise.allSettled(users.map((u) => deleteTestUser(admin, env, u)))
      ).filter((r) => r.status === 'rejected')
      if (failures.length > 0) {
        throw new Error(
          `Could not delete ${failures.length} test user(s); the next run sweeps them`,
        )
      }
    },
  }
}
