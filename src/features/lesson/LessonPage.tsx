import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { FullPageSpinner } from '../../app/guards'
import { useServices } from '../../app/services'
import { ScriptToggle } from '../../components/ScriptToggle'
import { useProfile, useUpdateProfile } from '../profile/useProfile'
import { buildPath, lessonStatus } from '../progress/path'
import { useCompleteLesson, useProgress, type SaveOutcome } from '../progress/useProgress'
import { lessonCopy } from './copy'
import { LessonNotFoundError } from './lessonApi'
import { LessonPlayer, type SaveStatus } from './LessonPlayer'
import { useCourse, useLesson } from './useLesson'

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

export function LessonPage() {
  const lessonId = Number(useParams().lessonId)
  const { lesson: lessonApi } = useServices()
  const { data: profile } = useProfile()
  const updateProfile = useUpdateProfile()
  const lesson = useLesson(lessonId)
  const course = useCourse()
  const progress = useProgress()
  const complete = useCompleteLesson()
  const [seed, setSeed] = useState(newSeed)

  // Locked lessons go back to the path. The server doesn't enforce order (content
  // can be reordered later); this keeps the normal flow honest. If the course or
  // progress can't load, fail open rather than block learning.
  const path = course.data && progress.data ? buildPath(course.data, progress.data) : null
  const waitingForPath = !path && !course.isError && !progress.isError

  // RequireOnboarded guarantees the profile is loaded before this route renders.
  if (!profile) return <FullPageSpinner />
  const copy = lessonCopy[profile.support_lang]

  if (lesson.isError || !Number.isInteger(lessonId)) {
    const notFound = lesson.error instanceof LessonNotFoundError || !Number.isInteger(lessonId)
    return (
      <main className="auth">
        <div className="notice notice--error" role="alert">
          {notFound ? copy.notFound : copy.loadError}
        </div>
        <div className="lesson-error__actions">
          {!notFound && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => void lesson.refetch()}
            >
              {copy.retry}
            </button>
          )}
          <Link to="/home" className="button">
            {copy.backHome}
          </Link>
        </div>
      </main>
    )
  }
  if (path && lessonStatus(path, lessonId) === 'locked') {
    return <Navigate to="/home" replace state={{ locked: lessonId }} />
  }
  if (!lesson.data || waitingForPath) return <FullPageSpinner />

  const { meta, content } = lesson.data
  return (
    <LessonPlayer
      // Remount on restart so the session starts over with a fresh shuffle.
      key={seed}
      content={content}
      title={profile.support_lang === 'hi' ? meta.titleHi : meta.titleEn}
      seed={seed}
      script={profile.script_pref}
      showRoman={profile.show_roman}
      hintsOnRequest={profile.track === 'heritage'}
      lang={profile.support_lang}
      audioUrl={lessonApi.audioUrl}
      onComplete={(score) => complete.mutate({ lessonId, score })}
      saveStatus={toSaveStatus(complete)}
      onRestart={() => {
        complete.reset()
        setSeed(newSeed())
      }}
      headerExtra={
        <ScriptToggle
          label="Script"
          value={profile.script_pref}
          disabled={updateProfile.isPending}
          onChange={(script) => updateProfile.mutate({ script_pref: script })}
        />
      }
    />
  )
}

function toSaveStatus(m: {
  isPending: boolean
  isError: boolean
  data: SaveOutcome | undefined
}): SaveStatus | undefined {
  if (m.isPending) return { state: 'saving' }
  if (m.isError) return { state: 'failed' }
  if (!m.data) return undefined
  return m.data.status === 'saved'
    ? { state: 'saved', xpEarned: m.data.result.xpEarned, streak: m.data.result.streak }
    : { state: 'queued' }
}
