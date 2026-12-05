import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { WelcomePage } from '../pages/WelcomePage'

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

const router = createBrowserRouter([{ path: '/', element: <WelcomePage /> }])

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
