import { expect, test } from '@playwright/test'
import { countMessagesTo, waitForCode } from '../src/test/mailpit'

const PASSWORD = 'correct-horse-42'
const uniqueEmail = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`

test('new learner signs up, confirms with a code, onboards, logs out and back in', async ({
  page,
}) => {
  const email = uniqueEmail()

  // Welcome -> sign up
  await page.goto('/')
  await page.getByRole('link', { name: /Get started/ }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  const seen = await countMessagesTo(email)
  await page.getByRole('button', { name: 'Create account' }).click()

  // Verify with the real emailed code (read from Mailpit)
  await expect(page).toHaveURL(/\/verify$/)
  await expect(page.getByText(`We sent a 6-digit code to ${email}`)).toBeVisible()
  const code = await waitForCode(email, seen)
  await page.getByLabel('6-digit code').fill(code)
  await page.getByRole('button', { name: 'Confirm email' }).click()

  // Onboarding: must land here (not bounced to /login by the auth guard)
  await expect(page).toHaveURL(/\/onboarding$/)
  await page.getByRole('radio', { name: /Devanagari/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: /हिन्दी/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: /understand spoken Sindhi/ }).check()
  await page.getByRole('button', { name: 'Start learning' }).click()

  // Home renders in the chosen script and support language
  await expect(page).toHaveURL(/\/home$/)
  await expect(page.getByText('भली करे आया')).toBeVisible()
  await expect(page.getByText('आपके पाठ जल्द आ रहे हैं।')).toBeVisible()

  // Session survives a reload
  await page.reload()
  await expect(page).toHaveURL(/\/home$/)

  // Log out -> welcome page; protected pages then redirect to login
  await page.getByRole('link', { name: /Log out|लॉग आउट/ }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/home')
  await expect(page).toHaveURL(/\/login$/)

  // Log back in -> straight home (already onboarded)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/\/home$/)

  // Signing up again with the same email says "log in instead"
  await page.getByRole('link', { name: /Log out|लॉग आउट/ }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/signup')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('another-password-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('You already have an account with this email')
})
