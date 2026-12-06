import type { Session } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { createAuthApi } from '../features/auth/authApi'
import { createLessonApi } from '../features/lesson/lessonApi'
import { createProfileApi } from '../features/profile/profileApi'
import { createProgressApi } from '../features/progress/progressApi'
import { supabase } from '../lib/supabase'
import { ServicesContext, SessionContext, type Services, type SessionState } from './services'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Lesson content rarely changes; avoid refetching on every focus/mount.
      staleTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
      retry: 2,
    },
  },
})

const services: Services = {
  auth: createAuthApi(supabase),
  profile: createProfileApi(supabase),
  lesson: createLessonApi(supabase),
  progress: createProgressApi(supabase),
  storage: window.localStorage,
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ServicesContext.Provider value={services}>
        <SessionProvider>{children}</SessionProvider>
      </ServicesContext.Provider>
    </QueryClientProvider>
  )
}

function SessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const [state, setState] = useState<SessionState>({ session: null, loading: true })

  useEffect(() => {
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ session: data.session, loading: false })
    })
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock the auth lock.
    const { data } = supabase.auth.onAuthStateChange((event, session: Session | null) => {
      setState({ session, loading: false })
      // Never let one learner's cached profile/progress show for the next person on this browser.
      if (event === 'SIGNED_OUT') client.clear()
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [client])

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>
}
