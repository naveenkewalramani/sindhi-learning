import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeProfileApi, fakeSession, makeProfile, renderApp } from '../../test/renderApp'
import { OnboardingPage } from './OnboardingPage'

const routes = [
  { path: '/onboarding', element: <OnboardingPage /> },
  { path: '/home', element: <p>home</p> },
]
const location = () => screen.getByTestId('location').textContent

describe('Onboarding', () => {
  it('walks through script, language, and starting point, then saves them', async () => {
    const profile = fakeProfileApi()
    renderApp({ routes, initialPath: '/onboarding', session: fakeSession, services: { profile } })

    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    const next = () => screen.getByRole('button', { name: /Continue|Start learning/ })
    expect(next()).toBeDisabled() // must choose before continuing

    await userEvent.click(screen.getByRole('radio', { name: /Devanagari/ }))
    await userEvent.click(next())

    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /हिन्दी/ }))
    await userEvent.click(next())

    expect(screen.getByText('Step 3 of 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /understand spoken Sindhi/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Start learning' }))

    await waitFor(() => expect(location()).toBe('/home'))
    expect(profile.update).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        script_pref: 'devanagari',
        support_lang: 'hi',
        track: 'heritage',
        onboarded_at: expect.any(String),
      }),
    )
  })

  it('remembers earlier answers when going back', async () => {
    renderApp({ routes, initialPath: '/onboarding', session: fakeSession })
    await userEvent.click(screen.getByRole('radio', { name: /Arabic script/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('radio', { name: /Arabic script/ })).toBeChecked()
  })

  it('skips straight home for someone who already finished onboarding', async () => {
    const profile = fakeProfileApi(makeProfile({ onboarded_at: '2026-12-01T00:00:00Z' }))
    renderApp({ routes, initialPath: '/onboarding', session: fakeSession, services: { profile } })
    await waitFor(() => expect(location()).toBe('/home'))
  })

  it('shows an error and stays put if saving fails', async () => {
    const profile = fakeProfileApi()
    profile.update = async () => {
      throw new Error('network down')
    }
    renderApp({ routes, initialPath: '/onboarding', session: fakeSession, services: { profile } })
    for (const option of [/Arabic script/, /English/, /new to Sindhi/]) {
      await userEvent.click(screen.getByRole('radio', { name: option }))
      await userEvent.click(screen.getByRole('button', { name: /Continue|Start learning/ }))
    }
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your choices')
    expect(location()).toBe('/onboarding')
  })
})
