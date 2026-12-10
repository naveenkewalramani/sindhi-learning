import { test as base, expect, type Page } from '@playwright/test'
import { hostedSuite } from '../tests/hosted/users'

type Suite = ReturnType<typeof hostedSuite>

/**
 * `hosted`: admin helpers plus automatic cleanup of every user the test creates.
 * Skipped (not failed) unless E2E_ALLOW_HOSTED=1, so public specs still run on their own.
 */
export const test = base.extend<{ hosted: Suite }>({
  // Playwright reads fixture dependencies from this destructuring, so it must stay (empty).
  // oxlint-disable-next-line no-empty-pattern
  hosted: async ({}, provide, testInfo) => {
    testInfo.skip(
      process.env.E2E_ALLOW_HOSTED !== '1',
      'Writes test users to hosted Supabase; set E2E_ALLOW_HOSTED=1',
    )
    const suite = hostedSuite()
    try {
      await provide(suite)
    } finally {
      await suite.cleanup()
    }
  },
})

export { expect }

export async function logIn(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}
