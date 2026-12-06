import { useCallback, useEffect, useRef } from 'react'

/**
 * Preloads every clip in the lesson up front (spec §3: preload all lesson audio at
 * lesson start), so playback is instant mid-exercise. Missing audio is simply
 * skipped — exercises never depend on sound being available.
 */
export function useLessonAudio(paths: readonly string[], toUrl: (path: string) => string) {
  const cache = useRef(new Map<string, HTMLAudioElement>())
  const key = paths.join('|')

  useEffect(() => {
    const clips = cache.current
    for (const path of key ? key.split('|') : []) {
      if (clips.has(path)) continue
      const audio = new Audio(toUrl(path))
      audio.preload = 'auto'
      clips.set(path, audio)
    }
    return () => {
      for (const audio of clips.values()) audio.pause()
      clips.clear()
    }
  }, [key, toUrl])

  return useCallback(
    (path: string | null) => {
      if (!path) return
      let audio = cache.current.get(path)
      if (!audio) {
        audio = new Audio(toUrl(path))
        cache.current.set(path, audio)
      }
      audio.currentTime = 0
      // play() rejects if the browser blocks autoplay or the file is missing; sound is optional.
      void Promise.resolve(audio.play()).catch(() => {})
    },
    [toUrl],
  )
}
