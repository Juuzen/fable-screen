import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { SELECT } from '../action/pickers'

const DEFAULT = ''

type Props = {
  label: string
  /** null stands for the default of the settings (only with `defaultSeconds`). */
  value: number | null
  onChange: (seconds: number | null) => void
  choices: readonly number[]
  /** What 0 means here: a cut, no fade, one track after the other. */
  zeroLabel: string
  /** Given, the first choice is "Default (N s)", for scenes that follow the settings. */
  defaultSeconds?: number
  className?: string
}

/** A duration in seconds, from a short list; a value set elsewhere stays selectable. */
export function SecondsSelect({
  label,
  value,
  onChange,
  choices,
  zeroLabel,
  defaultSeconds,
  className = '',
}: Props) {
  const { t } = useTranslation()
  const id = useId()
  const options =
    value === null || choices.includes(value) ? choices : [...choices, value].sort((a, b) => a - b)
  const name = (s: number) => (s === 0 ? zeroLabel : t('sceneEditor.seconds', { seconds: s }))

  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-slate-400 uppercase">
        {label}
      </label>
      <select
        id={id}
        className={SELECT}
        value={value === null ? DEFAULT : String(value)}
        onChange={(e) => onChange(e.target.value === DEFAULT ? null : Number(e.target.value))}
      >
        {defaultSeconds !== undefined && (
          <option value={DEFAULT}>
            {t('sceneEditor.default', { value: name(defaultSeconds) })}
          </option>
        )}
        {options.map((s) => (
          <option key={s} value={String(s)}>
            {name(s)}
          </option>
        ))}
      </select>
    </div>
  )
}
