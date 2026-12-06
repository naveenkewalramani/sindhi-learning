import { Link } from 'react-router'
import { ScriptText } from '../components/ScriptText'
import { ScriptToggle } from '../components/ScriptToggle'
import { useCourse } from '../features/lesson/useLesson'
import { useProfile, useUpdateProfile } from '../features/profile/useProfile'
import type { Database } from '../lib/database.types'

type LessonKind = Database['public']['Enums']['lesson_kind']

// Placeholder copy — to be verified by a native speaker before launch.
const WELCOME = { arabic: 'ڀلي ڪري آيا', devanagari: 'भली करे आया', roman: 'bhalī karē āyā' }

const COPY = {
  en: {
    lessons: 'Your lessons',
    start: 'Start',
    showRoman: 'Show pronunciation hints',
    logOut: 'Log out',
    script: 'Script',
    loading: 'Loading lessons…',
    error: 'We couldn’t load your lessons.',
    retry: 'Try again',
    empty: 'No lessons yet — check back soon.',
    kind: { alphabet: 'Letters', vocab: 'Words', sentences: 'Sentences' },
  },
  hi: {
    lessons: 'आपके पाठ',
    start: 'शुरू करें',
    showRoman: 'उच्चारण संकेत दिखाएँ',
    logOut: 'लॉग आउट',
    script: 'लिपि',
    loading: 'पाठ लोड हो रहे हैं…',
    error: 'आपके पाठ लोड नहीं हो सके।',
    retry: 'फिर से कोशिश करें',
    empty: 'अभी कोई पाठ नहीं — जल्द ही देखें।',
    kind: { alphabet: 'अक्षर', vocab: 'शब्द', sentences: 'वाक्य' },
  },
} satisfies Record<string, { kind: Record<LessonKind, string> } & Record<string, unknown>>

/**
 * Course list. Every lesson is open for now; locking, progress, streak and XP
 * arrive with the home path in phase 5.
 */
export function HomePage() {
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const course = useCourse()
  if (!profile) return null

  const lang = profile.support_lang
  const copy = COPY[lang]
  const title = (x: { titleEn: string; titleHi: string }) => (lang === 'hi' ? x.titleHi : x.titleEn)

  return (
    <div className="home">
      <header className="home__header">
        <ScriptText text={WELCOME} script={profile.script_pref} size="md" />
        <div className="home__controls">
          <ScriptToggle
            label={copy.script}
            value={profile.script_pref}
            disabled={update.isPending}
            onChange={(script) => update.mutate({ script_pref: script })}
          />
          <label className="switch">
            <input
              type="checkbox"
              checked={profile.show_roman}
              disabled={update.isPending}
              onChange={(e) => update.mutate({ show_roman: e.target.checked })}
            />
            {copy.showRoman}
          </label>
          <Link to="/logout" className="link-button">
            {copy.logOut}
          </Link>
        </div>
      </header>

      <main className="home__main">
        <h1 className="home__title">{copy.lessons}</h1>

        {course.isPending && <p className="home__status">{copy.loading}</p>}
        {course.isError && (
          <div className="notice notice--error" role="alert">
            {copy.error}{' '}
            <button type="button" className="link-button" onClick={() => void course.refetch()}>
              {copy.retry}
            </button>
          </div>
        )}
        {course.data?.length === 0 && <p className="home__status">{copy.empty}</p>}

        {course.data?.map((unit, u) => (
          <section key={unit.id} className="unit" aria-labelledby={`unit-${unit.id}`}>
            <h2 id={`unit-${unit.id}`} className="unit__title">
              <span className="unit__number">{u + 1}</span>
              {title(unit)}
            </h2>
            <ol className="unit__lessons">
              {unit.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link to={`/lesson/${lesson.id}`} className="lesson-card">
                    <span className="lesson-card__kind">{copy.kind[lesson.kind]}</span>
                    <span className="lesson-card__title">{title(lesson)}</span>
                    <span className="lesson-card__cta" aria-hidden="true">
                      {copy.start} →
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
    </div>
  )
}
