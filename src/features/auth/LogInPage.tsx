import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useServices } from '../../app/services'
import { Field, FormError, PasswordField, SubmitButton } from '../../components/form'
import { AUTH_MESSAGES } from './authErrors'
import { AuthLayout } from './AuthLayout'

interface LoginState {
  email?: string
  /** Where to return after login (set by RequireAuth). */
  from?: string
}

export function LogInPage() {
  const { auth } = useServices()
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as LoginState
  const [email, setEmail] = useState(state.email ?? '')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const result = await auth.signIn(email, password)
    setPending(false)

    switch (result.status) {
      case 'signed-in':
        return navigate(state.from ?? '/home', { replace: true })
      case 'needs-verification':
        // Account exists but email unconfirmed: send a fresh code and go verify.
        return navigate('/verify', { state: { email: email.trim(), resend: true } })
      case 'error':
        return setError(AUTH_MESSAGES[result.issue])
    }
  }

  return (
    <AuthLayout title="Welcome back">
      <form onSubmit={onSubmit}>
        <FormError>{error}</FormError>
        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <SubmitButton pending={pending}>Log in</SubmitButton>
      </form>
      <p className="auth__switch">
        <Link to="/forgot" state={{ email: email.trim() }}>
          Forgot password?
        </Link>
      </p>
      <p className="auth__switch">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </AuthLayout>
  )
}
