import { SCRIPT_META, textInScript, type Script, type SindhiText } from '../lib/sindhi'

interface ScriptTextProps {
  text: SindhiText
  script: Script
  /** Show the romanized pronunciation hint under the script. */
  showRoman?: boolean
  size?: 'md' | 'lg' | 'xl'
}

/**
 * Renders Sindhi in the learner's chosen script.
 * Direction and language are set on the element itself (not the page),
 * so Arabic-script text sits correctly inside an LTR English/Hindi UI.
 */
export function ScriptText({ text, script, showRoman = false, size = 'md' }: ScriptTextProps) {
  const { lang, dir } = SCRIPT_META[script]
  return (
    <span className={`script-text script-text--${size}`}>
      <span className={`sd sd--${script}`} lang={lang} dir={dir}>
        {textInScript(text, script)}
      </span>
      {showRoman && (
        <span className="sd-roman" lang="sd-Latn">
          {text.roman}
        </span>
      )}
    </span>
  )
}
