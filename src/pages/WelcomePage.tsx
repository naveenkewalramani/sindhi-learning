import { useState } from 'react'
import { Link } from 'react-router'
import { ScriptText } from '../components/ScriptText'
import { ScriptToggle } from '../components/ScriptToggle'
import type { Script, SindhiText } from '../lib/sindhi'

// Placeholder copy — to be verified by a native speaker before launch.
const WELCOME: SindhiText = {
  arabic: 'ڀلي ڪري آيا',
  devanagari: 'भली करे आया',
  roman: 'bhalī karē āyā',
}

export function WelcomePage() {
  const [script, setScript] = useState<Script>('arabic')

  return (
    <main className="welcome">
      <ScriptText text={WELCOME} script={script} showRoman size="xl" />
      <p className="welcome__tagline">Learn to read, hear, and speak Sindhi.</p>

      <ScriptToggle label="Preview script" value={script} onChange={setScript} />

      <div className="welcome__actions">
        <Link to="/signup" className="button button--primary">
          Get started — it&apos;s free
        </Link>
        <Link to="/login" className="button">
          I already have an account
        </Link>
      </div>
    </main>
  )
}
