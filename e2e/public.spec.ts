// No account needed: these never write to Supabase.
import { expect, test } from '@playwright/test'

test('the welcome page offers sign-up and log-in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Get started/ })).toHaveAttribute('href', '/signup')
  await expect(page.getByRole('link', { name: 'I already have an account' })).toHaveAttribute(
    'href',
    '/login',
  )
})

test('signed-out visitors are sent to log in from protected pages', async ({ page }) => {
  for (const path of ['/home', '/review', '/lesson/1', '/onboarding']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
  }
})

test('unknown pages go back to the welcome page', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page).toHaveURL(/\/$/)
})

test('the log-in page shows the form and a way to reset the password', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /Forgot/ })).toBeVisible()
})
