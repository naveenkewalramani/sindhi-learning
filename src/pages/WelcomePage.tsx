import { useState } from 'react'
import { ScriptText } from '../components/ScriptText'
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

      <div className="script-toggle" role="group" aria-label="Choose script">
        <button
          type="button"
          aria-pressed={script === 'arabic'}
          onClick={() => setScript('arabic')}
        >
          عربي
        </button>
        <button
          type="button"
          aria-pressed={script === 'devanagari'}
          onClick={() => setScript('devanagari')}
        >
          देवनागरी
        </button>
      </div>
    </main>
  )
}
