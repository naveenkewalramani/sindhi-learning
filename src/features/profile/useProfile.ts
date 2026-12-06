import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServices, useSession } from '../../app/services'
import type { Profile, ProfilePrefs } from './profileApi'

export const profileKey = (userId: string | undefined) => ['profile', userId] as const

export function useProfile() {
  const { profile } = useServices()
  const userId = useSession().session?.user.id
  return useQuery({
    queryKey: profileKey(userId),
    queryFn: () => profile.get(userId as string),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5,
  })
}

export function useUpdateProfile() {
  const { profile } = useServices()
  const queryClient = useQueryClient()
  const userId = useSession().session?.user.id
  return useMutation({
    mutationFn: (prefs: ProfilePrefs) => {
      if (!userId) throw new Error('Not signed in')
      return profile.update(userId, prefs)
    },
    onSuccess: (updated: Profile) => queryClient.setQueryData(profileKey(userId), updated),
  })
}
