import { useId, type ReactNode } from 'react'

export interface Choice<T extends string> {
  value: T
  title: ReactNode
  description?: ReactNode
}

/**
 * Big tappable cards built on native radio inputs, so keyboard (arrow keys),
 * screen readers, and form semantics work without custom ARIA.
 */
export function ChoiceCards<T extends string>({
  legend,
  choices,
  value,
  onChange,
}: {
  legend: string
  choices: Choice<T>[]
  value: T | null
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      {choices.map((choice) => (
        <label key={choice.value} className="choice">
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
          />
          <span className="choice__body">
            <span className="choice__title">{choice.title}</span>
            {choice.description && <span className="choice__desc">{choice.description}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
