import type { Session } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router'
import { vi } from 'vitest'
import { ServicesContext, SessionContext, type Services } from '../app/services'
import type { AuthApi } from '../features/auth/authApi'
import type { LessonApi } from '../features/lesson/lessonApi'
import type { Profile, ProfileApi } from '../features/profile/profileApi'

export function fakeAuth(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    signUp: vi.fn(async () => ({ status: 'needs-verification' as const })),
    signIn: vi.fn(async () => ({ status: 'signed-in' as const })),
    verifySignupCode: vi.fn(async () => ({ ok: true as const })),
    resendSignupCode: vi.fn(async () => ({ ok: true as const })),
    requestPasswordReset: vi.fn(async () => ({ ok: true as const })),
    resetPassword: vi.fn(async () => ({ ok: true as const })),
    signOut: vi.fn(async () => {}),
    ...overrides,
  }
}

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    display_name: null,
    script_pref: 'arabic',
    support_lang: 'en',
    track: null,
    show_roman: true,
    xp: 0,
    streak_count: 0,
    last_active_date: null,
    onboarded_at: null,
    created_at: '2026-12-05T00:00:00Z',
    updated_at: '2026-12-05T00:00:00Z',
    ...overrides,
  }
}

/** In-memory profile store with spies. */
export function fakeProfileApi(initial: Profile = makeProfile()): ProfileApi {
  let current = initial
  return {
    get: vi.fn(async () => current),
    update: vi.fn(async (_userId, prefs) => {
      current = { ...current, ...prefs } as Profile
      return current
    }),
  }
}

export function fakeLessonApi(overrides: Partial<LessonApi> = {}): LessonApi {
  return {
    getCourse: vi.fn(async () => []),
    getLesson: vi.fn(async () => {
      throw new Error('getLesson not stubbed')
    }),
    audioUrl: (path: string) => `/audio/${path}`,
    ...overrides,
  }
}

export const fakeSession = { user: { id: 'user-1' } } as Session

/** Shows the current path so tests can assert navigation. */
function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

export function renderApp(options: {
  routes: RouteObject[]
  initialPath: string
  initialState?: unknown
  services?: Partial<Services>
  session?: Session | null
}) {
  const services: Services = {
    auth: options.services?.auth ?? fakeAuth(),
    profile: options.services?.profile ?? fakeProfileApi(),
    lesson: options.services?.lesson ?? fakeLessonApi(),
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const withProbe = (element: ReactNode) => (
    <>
      {element}
      <LocationProbe />
    </>
  )
  const routes = options.routes.map((r) => ({ ...r, element: withProbe(r.element) }))
  const router = createMemoryRouter(routes, {
    initialEntries: [{ pathname: options.initialPath, state: options.initialState }],
  })

  render(
    <QueryClientProvider client={queryClient}>
      <ServicesContext.Provider value={services}>
        <SessionContext.Provider value={{ session: options.session ?? null, loading: false }}>
          <RouterProvider router={router} />
        </SessionContext.Provider>
      </ServicesContext.Provider>
    </QueryClientProvider>,
  )
  return { services, router }
}
