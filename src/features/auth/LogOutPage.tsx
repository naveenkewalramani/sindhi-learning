import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useServices } from '../../app/services'
import { FullPageSpinner } from '../../app/guards'

/**
 * Lives outside the auth guards, so the session flipping to null can't redirect
 * it mid-way (RequireAuth would otherwise send the learner to /login).
 */
export function LogOutPage() {
  const { auth } = useServices()
  const navigate = useNavigate()
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return // StrictMode double-invoke guard
    started.current = true
    void auth.signOut().finally(() => navigate('/', { replace: true }))
  }, [auth, navigate])

  return <FullPageSpinner />
}
