import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'

export type Profile = Database['public']['Tables']['profiles']['Row']

/** Columns a learner is allowed to change (mirrors the column-level GRANT in the migration). */
export type ProfilePrefs = Pick<
  Database['public']['Tables']['profiles']['Update'],
  'display_name' | 'script_pref' | 'support_lang' | 'track' | 'show_roman' | 'onboarded_at'
>

export function createProfileApi(client: SupabaseClient<Database>) {
  return {
    async get(userId: string): Promise<Profile> {
      const { data, error } = await client.from('profiles').select('*').eq('id', userId).single()
      if (error) throw error
      return data
    },

    async update(userId: string, prefs: ProfilePrefs): Promise<Profile> {
      const { data, error } = await client
        .from('profiles')
        .update(prefs)
        .eq('id', userId)
        .select('*')
        .single()
      if (error) throw error
      return data
    },
  }
}

export type ProfileApi = ReturnType<typeof createProfileApi>
