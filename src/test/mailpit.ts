// Reads emails captured by the local Supabase stack's Mailpit inbox (integration tests only).
const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'

interface MailpitSummary {
  ID: string
  Subject: string
}

async function messagesTo(email: string): Promise<MailpitSummary[]> {
  const query = encodeURIComponent(`to:"${email}"`)
  const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`)
  if (!res.ok) throw new Error(`Mailpit search failed: ${res.status}`)
  const body = (await res.json()) as { messages: MailpitSummary[] }
  return body.messages // newest first
}

export async function countMessagesTo(email: string): Promise<number> {
  return (await messagesTo(email)).length
}

/** Waits for a new email (beyond `seenCount`) and returns the 6-digit code in it. */
export async function waitForCode(
  email: string,
  seenCount: number,
  timeoutMs = 10_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const messages = await messagesTo(email)
    const newest = messages[0]
    if (messages.length > seenCount && newest) {
      const res = await fetch(`${MAILPIT_URL}/api/v1/message/${newest.ID}`)
      const message = (await res.json()) as { Text: string }
      const code = /\b(\d{6})\b/.exec(message.Text)?.[1]
      if (!code) throw new Error(`No 6-digit code in email "${newest.Subject}"`)
      return code
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`No new email for ${email} within ${timeoutMs}ms`)
}
