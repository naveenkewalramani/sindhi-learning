import type { Database } from './database.types'

type Enums = Database['public']['Enums']

/** Writing system the learner reads Sindhi in. Mirrors the `script_kind` DB enum. */
export type Script = Enums['script_kind']

/** Language used for meanings, instructions, and UI hints. Mirrors `support_lang`. */
export type SupportLang = Enums['support_lang']

/** Any Sindhi item (letter, word, sentence) stored in both scripts plus romanization. */
export interface SindhiText {
  arabic: string
  devanagari: string
  roman: string
}

interface ScriptMeta {
  /** BCP 47 tag — drives font fallback and screen-reader pronunciation. */
  lang: string
  dir: 'rtl' | 'ltr'
}

export const SCRIPT_META: Record<Script, ScriptMeta> = {
  arabic: { lang: 'sd-Arab', dir: 'rtl' },
  devanagari: { lang: 'sd-Deva', dir: 'ltr' },
}

export function textInScript(text: SindhiText, script: Script): string {
  return script === 'arabic' ? text.arabic : text.devanagari
}
