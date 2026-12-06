import type { Script } from '../lib/sindhi'

/** Two-button switch between Arabic and Devanagari script. */
export function ScriptToggle({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: Script
  onChange: (script: Script) => void
  label: string
  disabled?: boolean
}) {
  return (
    <div className="script-toggle" role="group" aria-label={label}>
      <button
        type="button"
        aria-pressed={value === 'arabic'}
        disabled={disabled}
        onClick={() => onChange('arabic')}
      >
        عربي
      </button>
      <button
        type="button"
        aria-pressed={value === 'devanagari'}
        disabled={disabled}
        onClick={() => onChange('devanagari')}
      >
        देवनागरी
      </button>
    </div>
  )
}
