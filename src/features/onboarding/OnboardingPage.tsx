import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ChoiceCards, type Choice } from '../../components/ChoiceCards'
import { FormError } from '../../components/form'
import { ScriptText } from '../../components/ScriptText'
import type { Database } from '../../lib/database.types'
import type { Script, SindhiText, SupportLang } from '../../lib/sindhi'
import { useProfile, useUpdateProfile } from '../profile/useProfile'

type Track = Database['public']['Enums']['learner_track']

const SAMPLE: SindhiText = {
  arabic: 'ڀلي ڪري آيا',
  devanagari: 'भली करे आया',
  roman: 'bhalī karē āyā',
}

const SCRIPT_CHOICES: Choice<Script>[] = [
  {
    value: 'arabic',
    title: <ScriptText text={SAMPLE} script="arabic" size="lg" />,
    description: 'Arabic script — used in most Sindhi books and newspapers.',
  },
  {
    value: 'devanagari',
    title: <ScriptText text={SAMPLE} script="devanagari" size="lg" />,
    description: 'Devanagari — familiar if you read Hindi.',
  },
]

const LANG_CHOICES: Choice<SupportLang>[] = [
  { value: 'en', title: 'English', description: 'Meanings and hints in English.' },
  { value: 'hi', title: 'हिन्दी', description: 'अर्थ और संकेत हिन्दी में।' },
]

const TRACK_CHOICES: Choice<Track>[] = [
  {
    value: 'beginner',
    title: "I'm new to Sindhi",
    description: 'Start from the very first letters and words.',
  },
  {
    value: 'heritage',
    title: 'I understand spoken Sindhi but can’t read it',
    description: 'Learn the script fast using words you already know by ear.',
  },
]

const STEPS = ['script', 'language', 'track'] as const

export function OnboardingPage() {
  const navigate = useNavigate()
  const profile = useProfile()
  const update = useUpdateProfile()
  const [step, setStep] = useState(0)
  const [script, setScript] = useState<Script | null>(null)
  const [lang, setLang] = useState<SupportLang | null>(null)
  const [track, setTrack] = useState<Track | null>(null)

  if (profile.data?.onboarded_at) return <Navigate to="/home" replace />

  const current = STEPS[step]
  const canContinue =
    (current === 'script' && script) ||
    (current === 'language' && lang) ||
    (current === 'track' && track)
  const isLast = step === STEPS.length - 1

  function next() {
    if (!canContinue) return
    if (!isLast) return setStep((s) => s + 1)
    update.mutate(
      {
        script_pref: script ?? 'arabic',
        support_lang: lang ?? 'en',
        track,
        onboarded_at: new Date().toISOString(),
      },
      { onSuccess: () => navigate('/home', { replace: true }) },
    )
  }

  return (
    <main className="onboarding">
      <p className="onboarding__progress" aria-live="polite">
        Step {step + 1} of {STEPS.length}
      </p>
      <form
        className="onboarding__card"
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        {current === 'script' && (
          <ChoiceCards
            legend="Which script do you want to read?"
            choices={SCRIPT_CHOICES}
            value={script}
            onChange={setScript}
          />
        )}
        {current === 'language' && (
          <ChoiceCards
            legend="Which language should we explain things in?"
            choices={LANG_CHOICES}
            value={lang}
            onChange={setLang}
          />
        )}
        {current === 'track' && (
          <ChoiceCards
            legend="Where are you starting from?"
            choices={TRACK_CHOICES}
            value={track}
            onChange={setTrack}
          />
        )}

        <FormError>
          {update.isError ? 'Could not save your choices. Please try again.' : null}
        </FormError>

        <div className="onboarding__actions">
          {step > 0 && (
            <button type="button" className="button" onClick={() => setStep((s) => s - 1)}>
              Back
            </button>
          )}
          <button
            type="submit"
            className="button button--primary"
            disabled={!canContinue || update.isPending}
            aria-busy={update.isPending}
          >
            {isLast ? (update.isPending ? 'Saving…' : 'Start learning') : 'Continue'}
          </button>
        </div>
        <p className="onboarding__note">You can change these any time.</p>
      </form>
    </main>
  )
}
