import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useServices } from '../../app/services'
import { Field, FormError, PasswordField, SubmitButton } from '../../components/form'
import { AUTH_MESSAGES } from './authErrors'
import { AuthLayout } from './AuthLayout'

export function SignUpPage() {
  const { auth } = useServices()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    setAlreadyRegistered(false)
    const result = await auth.signUp(email, password)
    setPending(false)

    switch (result.status) {
      case 'needs-verification':
        return navigate('/verify', { state: { email: email.trim() } })
      case 'signed-in':
        return navigate('/onboarding')
      case 'already-registered':
        return setAlreadyRegistered(true)
      case 'error':
        return setError(AUTH_MESSAGES[result.issue])
    }
  }

  return (
    <AuthLayout title="Create your account">
      <form onSubmit={onSubmit}>
        {alreadyRegistered && (
          <div className="notice notice--info" role="alert">
            {AUTH_MESSAGES['already-registered']}{' '}
            <Link to="/login" state={{ email: email.trim() }}>
              Log in
            </Link>
          </div>
        )}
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
          autoComplete="new-password"
          minLength={8}
          required
          hint="At least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <SubmitButton pending={pending}>Create account</SubmitButton>
      </form>
      <p className="auth__switch">
        Already have an account?{' '}
        <Link to="/login" state={{ email: email.trim() }}>
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
