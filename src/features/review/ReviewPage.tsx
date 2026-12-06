import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { FullPageSpinner } from '../../app/guards'
import { useServices, useSession } from '../../app/services'
import type { SupportLang } from '../../lib/sindhi'
import { lessonCopy } from '../lesson/copy'
import { LessonPlayer } from '../lesson/LessonPlayer'
import { toSaveStatus } from '../lesson/saveStatus'
import { useProfile } from '../profile/useProfile'
import { browserTimeZone, localDate } from '../progress/streak'
import { useCompleteReview, useReviewSummary } from '../progress/useProgress'
import { relativeDay } from './relativeDay'

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

/** Today's due items as one session; results move each item between Leitner boxes. */
export function ReviewPage() {
  const { lesson: lessonApi } = useServices()
  const userId = useSession().session?.user.id
  const { data: profile } = useProfile()
  const complete = useCompleteReview()
  const [seed] = useState(newSeed)
  const review = useQuery({
    queryKey: ['review', userId],
    queryFn: () => lessonApi.getReview(browserTimeZone()),
    enabled: Boolean(userId),
    // The due list is a snapshot for this session: never swap it out mid-review,
    // and fetch a fresh one next time the page opens.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  if (!profile) return <FullPageSpinner />
  const lang = profile.support_lang
  const copy = lessonCopy[lang]

  if (review.isError) {
    return (
      <main className="auth">
        <div className="notice notice--error" role="alert">
          {copy.review.loadError}
        </div>
        <div className="lesson-error__actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => void review.refetch()}
          >
            {copy.retry}
          </button>
          <Link to="/home" className="button">
            {copy.backHome}
          </Link>
        </div>
      </main>
    )
  }
  if (!review.data) return <FullPageSpinner />
  if (review.data.items.length === 0) return <CaughtUp lang={lang} />

  return (
    <LessonPlayer
      mode="review"
      content={review.data}
      title={copy.review.title}
      seed={seed}
      script={profile.script_pref}
      showRoman={profile.show_roman}
      hintsOnRequest={profile.track === 'heritage'}
      lang={lang}
      audioUrl={lessonApi.audioUrl}
      onComplete={(_score, items) => complete.mutate(items)}
      saveStatus={toSaveStatus(complete)}
    />
  )
}

function CaughtUp({ lang }: { lang: SupportLang }) {
  const copy = lessonCopy[lang]
  const summary = useReviewSummary()
  const next = summary.data?.nextDueOn
  return (
    <main className="auth review-empty">
      <h1 className="review-empty__title">
        <span aria-hidden="true">🌱 </span>
        {copy.review.caughtUp}
      </h1>
      <p>
        {next ? copy.review.comeBack(relativeDay(next, localDate(), lang)) : copy.review.nothingDue}
      </p>
      <Link to="/home" className="button button--primary">
        {copy.backHome}
      </Link>
    </main>
  )
}
