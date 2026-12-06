import { Navigate, Outlet, useLocation } from 'react-router'
import { useProfile } from '../features/profile/useProfile'
import { CompletionSync } from '../features/progress/useProgress'
import { useSession } from './services'

export function FullPageSpinner() {
  return (
    <div className="spinner-page" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="visually-hidden">Loading…</span>
    </div>
  )
}

/** Signed-out pages (welcome, sign up, log in, forgot password). */
export function GuestOnly() {
  const { session, loading } = useSession()
  if (loading) return <FullPageSpinner />
  return session ? <Navigate to="/home" replace /> : <Outlet />
}

/** Requires a session; remembers where the learner was going. */
export function RequireAuth() {
  const { session, loading } = useSession()
  const location = useLocation()
  if (loading) return <FullPageSpinner />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** Requires onboarding to be finished; otherwise sends the learner to set up. */
export function RequireOnboarded() {
  const profile = useProfile()
  if (profile.isPending) return <FullPageSpinner />
  if (profile.isError) {
    return (
      <main className="auth">
        <div className="notice notice--error" role="alert">
          We couldn&apos;t load your profile.{' '}
          <button type="button" className="link-button" onClick={() => void profile.refetch()}>
            Try again
          </button>
        </div>
      </main>
    )
  }
  if (!profile.data.onboarded_at) return <Navigate to="/onboarding" replace />
  return (
    <>
      <CompletionSync />
      <Outlet />
    </>
  )
}
