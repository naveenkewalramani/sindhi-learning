/** Writing system the learner reads Sindhi in. */
export type Script = 'arabic' | 'devanagari'

/** Language used for meanings, instructions, and UI hints. */
export type SupportLang = 'en' | 'hi'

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
