import type { Phrase } from './types.ts'

/** Sindhi shown in the app's own UI. Reviewed alongside the course (`pnpm content:review`). */
export const WELCOME: Phrase = {
  key: 'welcome-banner',
  arabic: 'ڀلي ڪري آيا',
  devanagari: 'भली करे आया',
  roman: 'bhalī karē āyā',
  en: 'Welcome',
  hi: 'स्वागत है',
  note: 'Home screen greeting. Natural for someone returning to the app?',
}

export const PHRASES: Phrase[] = [WELCOME]
