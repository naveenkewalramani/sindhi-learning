import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router'
import { WelcomePage } from '../pages/WelcomePage'
import { AppProviders } from './AppProviders'
import { FullPageSpinner, GuestOnly, RequireAuth, RequireOnboarded } from './guards'

// Route-level code splitting keeps the first load small (spec §3 budget).
const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))

const SignUpPage = named(() => import('../features/auth/SignUpPage'), 'SignUpPage')
const LogInPage = named(() => import('../features/auth/LogInPage'), 'LogInPage')
const VerifyEmailPage = named(() => import('../features/auth/VerifyEmailPage'), 'VerifyEmailPage')
const ForgotPasswordPage = named(
  () => import('../features/auth/ForgotPasswordPage'),
  'ForgotPasswordPage',
)
const ResetPasswordPage = named(
  () => import('../features/auth/ResetPasswordPage'),
  'ResetPasswordPage',
)
const OnboardingPage = named(
  () => import('../features/onboarding/OnboardingPage'),
  'OnboardingPage',
)
const LogOutPage = named(() => import('../features/auth/LogOutPage'), 'LogOutPage')
const HomePage = named(() => import('../pages/HomePage'), 'HomePage')
const LessonPage = named(() => import('../features/lesson/LessonPage'), 'LessonPage')
const ReviewPage = named(() => import('../features/review/ReviewPage'), 'ReviewPage')

function RootLayout() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Outlet />
    </Suspense>
  )
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/', element: <WelcomePage /> },
          { path: '/signup', element: <SignUpPage /> },
          { path: '/login', element: <LogInPage /> },
          { path: '/forgot', element: <ForgotPasswordPage /> },
        ],
      },
      // Outside GuestOnly on purpose: verifying a code signs the user in mid-flow,
      // and these pages must finish (navigate / save password) themselves.
      { path: '/verify', element: <VerifyEmailPage /> },
      { path: '/reset', element: <ResetPasswordPage /> },
      { path: '/logout', element: <LogOutPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/onboarding', element: <OnboardingPage /> },
          {
            element: <RequireOnboarded />,
            children: [
              { path: '/home', element: <HomePage /> },
              { path: '/lesson/:lessonId', element: <LessonPage /> },
              { path: '/review', element: <ReviewPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  )
}
