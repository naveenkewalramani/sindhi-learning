import { useEffect, useState } from 'react'

export const RESEND_COOLDOWN_SECONDS = 60

/** "Send a new code" with a countdown matching the server's 60s email rate limit. */
export function ResendCodeButton({
  onResend,
  startCoolingDown = true,
}: {
  onResend: () => Promise<boolean>
  /** Start with a cooldown when a code was just sent. */
  startCoolingDown?: boolean
}) {
  const [secondsLeft, setSecondsLeft] = useState(startCoolingDown ? RESEND_COOLDOWN_SECONDS : 0)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (secondsLeft <= 0) return
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [secondsLeft])

  async function resend() {
    setSending(true)
    const sent = await onResend()
    setSending(false)
    if (sent) setSecondsLeft(RESEND_COOLDOWN_SECONDS)
  }

  const waiting = secondsLeft > 0
  return (
    <button type="button" className="link-button" disabled={waiting || sending} onClick={resend}>
      {waiting ? `Send a new code in ${secondsLeft}s` : sending ? 'Sending…' : 'Send a new code'}
    </button>
  )
}
