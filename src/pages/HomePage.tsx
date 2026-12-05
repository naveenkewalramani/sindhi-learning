import { Link } from 'react-router'
import { ScriptText } from '../components/ScriptText'
import { useProfile } from '../features/profile/useProfile'

const WELCOME = { arabic: 'ڀلي ڪري آيا', devanagari: 'भली करे आया', roman: 'bhalī karē āyā' }

/** Placeholder until the unit path lands (phase 5). */
export function HomePage() {
  const { data: profile } = useProfile()
  if (!profile) return null

  return (
    <main className="welcome">
      <ScriptText
        text={WELCOME}
        script={profile.script_pref}
        showRoman={profile.show_roman}
        size="xl"
      />
      <p className="welcome__tagline">
        {profile.support_lang === 'hi' ? 'आपके पाठ जल्द आ रहे हैं।' : 'Your lessons are coming soon.'}
      </p>
      <Link to="/logout" className="button">
        {profile.support_lang === 'hi' ? 'लॉग आउट' : 'Log out'}
      </Link>
    </main>
  )
}
