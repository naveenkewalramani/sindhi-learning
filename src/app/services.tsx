import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { AuthApi } from '../features/auth/authApi'
import type { LessonApi } from '../features/lesson/lessonApi'
import type { ProfileApi } from '../features/profile/profileApi'
import type { KeyValueStore } from '../features/progress/completionQueue'
import type { ProgressApi } from '../features/progress/progressApi'

/**
 * Dependency-injection seams. Production wires real Supabase-backed APIs in
 * AppProviders; component tests pass fakes, no network or mocking library needed.
 */
export interface Services {
  auth: AuthApi
  profile: ProfileApi
  lesson: LessonApi
  progress: ProgressApi
  /** Where unsent lesson results wait (localStorage in the browser). */
  storage: KeyValueStore
}

export const ServicesContext = createContext<Services | null>(null)

export function useServices(): Services {
  const services = useContext(ServicesContext)
  if (!services) throw new Error('useServices must be used inside <ServicesContext.Provider>')
  return services
}

export interface SessionState {
  session: Session | null
  /** True until the stored session has been read on startup (prevents redirect flicker). */
  loading: boolean
}

export const SessionContext = createContext<SessionState>({ session: null, loading: true })

export function useSession(): SessionState {
  return useContext(SessionContext)
}
