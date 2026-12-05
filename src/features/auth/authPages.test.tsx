import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeAuth, renderApp } from '../../test/renderApp'
import { LogInPage } from './LogInPage'
import { SignUpPage } from './SignUpPage'
import { VerifyEmailPage } from './VerifyEmailPage'

const routes = [
  { path: '/signup', element: <SignUpPage /> },
  { path: '/login', element: <LogInPage /> },
  { path: '/verify', element: <VerifyEmailPage /> },
  { path: '/onboarding', element: <p>onboarding</p> },
  { path: '/home', element: <p>home</p> },
]

const location = () => screen.getByTestId('location').textContent

async function fillSignUp(email: string, password: string) {
  await userEvent.type(screen.getByLabelText('Email'), email)
  await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('Sign up page', () => {
  it('sends a new learner to enter their emailed code', async () => {
    const { services } = renderApp({ routes, initialPath: '/signup' })
    await fillSignUp('asha@example.com', 'long-enough-pw')

    await waitFor(() => expect(location()).toBe('/verify'))
    expect(services.auth.signUp).toHaveBeenCalledWith('asha@example.com', 'long-enough-pw')
    expect(screen.getByText(/We sent a 6-digit code to asha@example.com/)).toBeInTheDocument()
  })

  it('tells an existing user to log in, with their email carried over', async () => {
    const auth = fakeAuth({ signUp: async () => ({ status: 'already-registered' }) })
    renderApp({ routes, initialPath: '/signup', services: { auth } })
    await fillSignUp('asha@example.com', 'long-enough-pw')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('You already have an account with this email')
    await userEvent.click(within(alert).getByRole('link', { name: 'Log in' }))
    expect(location()).toBe('/login')
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
  })

  it('shows a friendly error for a weak password', async () => {
    const auth = fakeAuth({ signUp: async () => ({ status: 'error', issue: 'weak-password' }) })
    renderApp({ routes, initialPath: '/signup', services: { auth } })
    await fillSignUp('asha@example.com', 'long-enough-pw')
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 8 characters')
  })
})

describe('Log in page', () => {
  it('goes home after a successful login', async () => {
    renderApp({ routes, initialPath: '/login' })
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(location()).toBe('/home'))
  })

  it('returns to the page the learner was heading to', async () => {
    renderApp({ routes, initialPath: '/login', initialState: { from: '/onboarding' } })
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(location()).toBe('/onboarding'))
  })

  it('sends an unconfirmed account to verify and resends a code exactly once', async () => {
    const auth = fakeAuth({ signIn: async () => ({ status: 'needs-verification' }) })
    renderApp({ routes, initialPath: '/login', services: { auth } })
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(location()).toBe('/verify'))
    expect(await screen.findByText(/We sent a new code to asha@example.com/)).toBeInTheDocument()
    expect(auth.resendSignupCode).toHaveBeenCalledTimes(1)
  })

  it('shows a clear message for a wrong password', async () => {
    const auth = fakeAuth({
      signIn: async () => ({ status: 'error', issue: 'invalid-credentials' }),
    })
    renderApp({ routes, initialPath: '/login', services: { auth } })
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'nope-nope-nope')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("email and password don't match")
  })
})

describe('Verify email page', () => {
  it('keeps only digits, max 6, and continues to onboarding on success', async () => {
    const { services } = renderApp({
      routes,
      initialPath: '/verify',
      initialState: { email: 'asha@example.com' },
    })
    const input = screen.getByLabelText('6-digit code')
    await userEvent.type(input, '12a3 45678')
    expect(input).toHaveValue('123456')

    await userEvent.click(screen.getByRole('button', { name: 'Confirm email' }))
    await waitFor(() => expect(location()).toBe('/onboarding'))
    expect(services.auth.verifySignupCode).toHaveBeenCalledWith('asha@example.com', '123456')
  })

  it('asks for the email when arriving without one', () => {
    renderApp({ routes, initialPath: '/verify' })
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
  })

  it('makes the learner wait before resending', () => {
    renderApp({ routes, initialPath: '/verify', initialState: { email: 'asha@example.com' } })
    expect(screen.getByRole('button', { name: /Send a new code in 60s/ })).toBeDisabled()
  })
})
