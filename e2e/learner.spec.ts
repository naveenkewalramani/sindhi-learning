// Real learner journeys against hosted Supabase. Each test makes its own users and deletes them.
import { buildLessonPlan, buildReviewPlan } from '../src/engine'
import { createLessonApi } from '../src/features/lesson/lessonApi'
import { createProgressApi } from '../src/features/progress/progressApi'
import { createUnconfirmedUser, makeReviewsDue } from '../tests/hosted/admin'
import { PINNED_SEED, pinRandom, playPlan } from './driver'
import { expect, logIn, test } from './fixtures'

test('a new learner onboards, finishes the first lesson and keeps the XP', async ({
  page,
  hosted,
}) => {
  const learner = await hosted.signedInUser()
  const lessons = createLessonApi(learner.client)
  const firstLesson = (await lessons.getCourse())[0]!.lessons[0]!
  const { content } = await lessons.getLesson(firstLesson.id)
  await pinRandom(page)

  await logIn(page, learner.email, learner.password)
  await expect(page).toHaveURL(/\/onboarding$/)
  await page.getByRole('radio', { name: /Arabic script/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: /^English/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: /new to Sindhi/ }).check()
  await page.getByRole('button', { name: 'Start learning' }).click()

  await expect(page).toHaveURL(/\/home$/)
  await expect(page.getByRole('heading', { name: 'Your path' })).toBeVisible()
  // Option names in the driver assume no pronunciation hints.
  const hints = page.getByLabel('Show pronunciation hints')
  if (await hints.isChecked()) {
    await hints.uncheck()
    await expect(hints).not.toBeChecked()
  }

  await page.locator('a[aria-current="step"]').click()
  await expect(page).toHaveURL(new RegExp(`/lesson/${firstLesson.id}$`))
  await playPlan(page, buildLessonPlan(content, { seed: PINNED_SEED }), content)

  await expect(page.getByRole('heading', { name: 'Lesson complete!' })).toBeVisible()
  await expect(page.getByText('+20')).toBeVisible()
  await page.getByRole('link', { name: 'Back to lessons' }).click()
  await expect(page.getByText('20 XP')).toBeVisible()
  await expect(page.getByText('1-day streak')).toBeVisible()

  // Saved on the server, not just in the page.
  await page.reload()
  await expect(page.getByText('20 XP')).toBeVisible()
  expect((await createProgressApi(learner.client).getProgress()).get(firstLesson.id)).toBe(100)

  await page.getByRole('link', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/home')
  await expect(page).toHaveURL(/\/login$/)
})

test('a learner with due items reviews them from Home', async ({ page, hosted }) => {
  const learner = await hosted.signedInUser()
  const { error } = await hosted.admin
    .from('profiles')
    .update({
      onboarded_at: new Date().toISOString(),
      script_pref: 'arabic',
      support_lang: 'en',
      track: 'beginner',
      show_roman: false,
    })
    .eq('id', learner.id)
  if (error) throw error

  const lessons = createLessonApi(learner.client)
  const firstLesson = (await lessons.getCourse())[0]!.lessons[0]!
  await createProgressApi(learner.client).completeLesson({
    completionId: crypto.randomUUID(),
    lessonId: firstLesson.id,
    score: 100,
    timeZone: 'UTC',
  })
  const due = await makeReviewsDue(hosted.admin, learner.id)
  // Due on 2000-01-01, so the browser's time zone doesn't matter.
  const review = await lessons.getReview('UTC')
  await pinRandom(page)

  await logIn(page, learner.email, learner.password)
  await expect(page).toHaveURL(/\/home$/)
  await page.getByRole('link', { name: new RegExp(`${due} items? to review`) }).click()
  await expect(page).toHaveURL(/\/review$/)
  await playPlan(page, buildReviewPlan(review, { seed: PINNED_SEED }), review)

  await expect(page.getByRole('heading', { name: 'Review done!' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Practice again' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to lessons' }).click()
  if (due <= review.items.length) {
    await expect(page.getByText('All caught up')).toBeVisible()
  }
})

test('a new account is confirmed with the emailed code', async ({ page, hosted }) => {
  // The admin API returns the code without sending an email.
  const user = hosted.track(await createUnconfirmedUser(hosted.admin, hosted.env))
  test.skip(
    user.code.length !== 6,
    `Hosted Auth sends ${user.code.length}-digit codes; run pnpm auth:push to switch to 6`,
  )

  // Straight to /verify: going via log-in would send a fresh code by email.
  await page.goto('/verify')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('6-digit code').fill(user.code)
  await page.getByRole('button', { name: 'Confirm email' }).click()
  await expect(page).toHaveURL(/\/onboarding$/)
})
