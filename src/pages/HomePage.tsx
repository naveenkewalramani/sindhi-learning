import { Link, useLocation } from 'react-router'
import { ScriptText } from '../components/ScriptText'
import { ScriptToggle } from '../components/ScriptToggle'
import { WELCOME } from '../content/phrases'
import { useCourse } from '../features/lesson/useLesson'
import { useProfile, useUpdateProfile } from '../features/profile/useProfile'
import { buildPath, type PathLesson } from '../features/progress/path'
import type { ReviewSummary } from '../features/progress/progressApi'
import { currentStreak, localDate, practisedToday } from '../features/progress/streak'
import { useProgress, useReviewSummary } from '../features/progress/useProgress'
import { relativeDay } from '../features/review/relativeDay'
import type { SupportLang } from '../lib/sindhi'
import type { Database } from '../lib/database.types'

type LessonKind = Database['public']['Enums']['lesson_kind']

const COPY = {
  en: {
    lessons: 'Your path',
    start: 'Start',
    practise: 'Practise',
    locked: 'Locked',
    best: (n: number) => `Best ${n}%`,
    lockedNotice: 'Finish the lessons before it to unlock that one.',
    showRoman: 'Show pronunciation hints',
    logOut: 'Log out',
    script: 'Script',
    streak: (n: number) => `${n}-day streak`,
    streakToday: 'Practised today',
    streakPrompt: 'Do a lesson today to keep your streak',
    xp: (n: number) => `${n} XP`,
    loading: 'Loading lessons…',
    error: 'We couldn’t load your lessons.',
    retry: 'Try again',
    empty: 'No lessons yet — check back soon.',
    kind: { alphabet: 'Letters', vocab: 'Words', sentences: 'Sentences' },
    review: 'Review',
    reviewDue: (n: number) => (n === 1 ? '1 item to review' : `${n} items to review`),
    reviewCta: 'Review',
    reviewCaughtUp: 'All caught up',
    reviewNext: (when: string) => `Next review ${when}`,
  },
  hi: {
    lessons: 'आपका रास्ता',
    start: 'शुरू करें',
    practise: 'अभ्यास करें',
    locked: 'बंद',
    best: (n: number) => `सर्वश्रेष्ठ ${n}%`,
    lockedNotice: 'उसे खोलने के लिए पहले के पाठ पूरे करें।',
    showRoman: 'उच्चारण संकेत दिखाएँ',
    logOut: 'लॉग आउट',
    script: 'लिपि',
    streak: (n: number) => `${n} दिन की लय`,
    streakToday: 'आज अभ्यास हो गया',
    streakPrompt: 'अपनी लय बनाए रखने के लिए आज एक पाठ करें',
    xp: (n: number) => `${n} XP`,
    loading: 'पाठ लोड हो रहे हैं…',
    error: 'आपके पाठ लोड नहीं हो सके।',
    retry: 'फिर से कोशिश करें',
    empty: 'अभी कोई पाठ नहीं — जल्द ही देखें।',
    kind: { alphabet: 'अक्षर', vocab: 'शब्द', sentences: 'वाक्य' },
    review: 'दोहराई',
    reviewDue: (n: number) => `दोहराने के लिए ${n}`,
    reviewCta: 'दोहराएँ',
    reviewCaughtUp: 'सब दोहरा लिया',
    reviewNext: (when: string) => `अगली दोहराई ${when}`,
  },
}

type Copy = (typeof COPY)['en']
type KindLabels = Record<LessonKind, string>
COPY.en.kind satisfies KindLabels
COPY.hi.kind satisfies KindLabels

/** Home path: lessons unlock in order; header shows streak and XP. */
export function HomePage() {
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const course = useCourse()
  const progress = useProgress()
  const reviewSummary = useReviewSummary()
  const location = useLocation()
  if (!profile) return null

  const lang = profile.support_lang
  const copy = COPY[lang]
  const title = (x: { titleEn: string; titleHi: string }) => (lang === 'hi' ? x.titleHi : x.titleEn)
  // Until progress loads, treat nothing as done: the first lesson is still open.
  const path = course.data ? buildPath(course.data, progress.data ?? new Map()) : null
  const streak = currentStreak(profile)
  const doneToday = practisedToday(profile)
  const arrivedLocked = (location.state as { locked?: number } | null)?.locked !== undefined

  return (
    <div className="home">
      <header className="home__header">
        <ScriptText text={WELCOME} script={profile.script_pref} size="md" />
        <div className="home__stats">
          <span
            className={`stat stat--streak${doneToday ? ' stat--active' : ''}`}
            title={doneToday ? copy.streakToday : copy.streakPrompt}
          >
            <span aria-hidden="true">🔥</span> {copy.streak(streak)}
          </span>
          <span className="stat stat--xp">
            <span aria-hidden="true">⭐</span> {copy.xp(profile.xp)}
          </span>
        </div>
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
        {reviewSummary.data && reviewSummary.data.learned > 0 && (
          <ReviewCard summary={reviewSummary.data} copy={copy} lang={lang} />
        )}

        <h1 className="home__title">{copy.lessons}</h1>

        {arrivedLocked && (
          <p className="notice notice--info" role="status">
            {copy.lockedNotice}
          </p>
        )}
        {course.isPending && <p className="home__status">{copy.loading}</p>}
        {course.isError && (
          <div className="notice notice--error" role="alert">
            {copy.error}{' '}
            <button type="button" className="link-button" onClick={() => void course.refetch()}>
              {copy.retry}
            </button>
          </div>
        )}
        {path?.length === 0 && <p className="home__status">{copy.empty}</p>}

        {path?.map((unit, u) => (
          <section key={unit.id} className="unit" aria-labelledby={`unit-${unit.id}`}>
            <h2 id={`unit-${unit.id}`} className="unit__title">
              <span className="unit__number">{u + 1}</span>
              {title(unit)}
            </h2>
            <ol className="unit__lessons">
              {unit.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <LessonCard lesson={lesson} title={title(lesson)} copy={copy} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
    </div>
  )
}

function LessonCard({ lesson, title, copy }: { lesson: PathLesson; title: string; copy: Copy }) {
  const kind = <span className="lesson-card__kind">{copy.kind[lesson.kind]}</span>
  const heading = <span className="lesson-card__title">{title}</span>

  if (lesson.status === 'locked') {
    return (
      <div className="lesson-card lesson-card--locked" aria-disabled="true">
        {kind}
        {heading}
        <span className="lesson-card__cta">
          <span aria-hidden="true">🔒 </span>
          {copy.locked}
        </span>
      </div>
    )
  }

  const done = lesson.status === 'done'
  return (
    <Link
      to={`/lesson/${lesson.id}`}
      className={`lesson-card lesson-card--${lesson.status}${lesson.isNext ? ' lesson-card--next' : ''}`}
      aria-current={lesson.isNext ? 'step' : undefined}
    >
      {kind}
      {heading}
      <span className="lesson-card__cta">
        {done && lesson.bestScore !== null && (
          <span className="lesson-card__score">
            <span aria-hidden="true">✓ </span>
            {copy.best(lesson.bestScore)}
          </span>
        )}
        <span aria-hidden="true">{done ? copy.practise : copy.start} →</span>
      </span>
    </Link>
  )
}

/** Hidden until something is learned; then either a call to review or when the next one is. */
function ReviewCard({
  summary,
  copy,
  lang,
}: {
  summary: ReviewSummary
  copy: Copy
  lang: SupportLang
}) {
  const label = <span className="lesson-card__kind">{copy.review}</span>
  if (summary.due === 0) {
    return (
      <div className="lesson-card review-card review-card--idle">
        {label}
        <span className="lesson-card__title">{copy.reviewCaughtUp}</span>
        {summary.nextDueOn && (
          <span className="review-card__next">
            {copy.reviewNext(relativeDay(summary.nextDueOn, localDate(), lang))}
          </span>
        )}
      </div>
    )
  }
  return (
    <Link to="/review" className="lesson-card review-card review-card--due">
      {label}
      <span className="lesson-card__title">{copy.reviewDue(summary.due)}</span>
      <span className="lesson-card__cta" aria-hidden="true">
        {copy.reviewCta} →
      </span>
    </Link>
  )
}
