import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { TRANSITIONS, type Encounter, type Transition } from '@/domain'

import { SELECT } from '../action/pickers'

type Choice = Encounter['transition']

/** How an encounter takes the screen. With `defaultValue`, the first choice follows the settings. */
export function TransitionSelect({
  label,
  value,
  onChange,
  defaultValue,
}: {
  label: string
  value: Choice
  onChange: (value: Choice) => void
  defaultValue?: Transition | null
}) {
  const { t } = useTranslation()
  const id = useId()
  const name = (v: Transition | 'none' | null) => t(`ambience.transitions.${v ?? 'none'}`)
  return (
    <div className="flex w-64 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-slate-400 uppercase">
        {label}
      </label>
      <select
        id={id}
        className={SELECT}
        value={value ?? ''}
        onChange={(e) => onChange((e.target.value || null) as Choice)}
      >
        {defaultValue !== undefined && (
          <option value="">{t('sceneEditor.default', { value: name(defaultValue) })}</option>
        )}
        {(['none', ...TRANSITIONS] as const).map((v) => (
          <option key={v} value={v}>
            {name(v)}
          </option>
        ))}
      </select>
    </div>
  )
}
