import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useCustomEffects } from '@/app/library/assetHooks'
import {
  ABILITY_TYPES,
  ACTION_KINDS,
  BUILTIN_EFFECTS,
  customEffectRef,
  readyEffectRef,
  STATUS_IDS,
  type AbilityType,
  type ActionKind,
  type EffectRef,
  type StatusId,
} from '@/domain'
import { READY_EFFECTS, type EffectType, type StudioEffect } from '@/effects'
import {
  GameSymbol,
  GameTerm,
  KIND_SYMBOLS,
  STATUS_VISUALS,
  StatusIcon,
  type SymbolId,
} from '@/features/display'

import { useEffectName } from './effectName'

export const SELECT =
  'h-10 w-full rounded-md border border-slate-600 bg-slate-950 px-3 text-slate-100 focus:border-indigo-400 focus:outline-none disabled:opacity-40'

const LABEL = 'text-xs font-medium tracking-wide text-slate-400 uppercase'

/** `<select>` can't hold null: the "no effect" option uses this value. */
const NONE = ''

type Choice = { ref: EffectRef; name: string }

function Choices({ label, choices }: { label: string; choices: readonly Choice[] }) {
  if (choices.length === 0) return null
  return (
    <optgroup label={label}>
      {choices.map(({ ref, name }) => (
        <option key={ref} value={ref}>
          {name}
        </option>
      ))}
    </optgroup>
  )
}

type EffectSelectProps = {
  value: EffectRef | null
  onChange: (effect: EffectRef | null) => void
  disabled?: boolean
  id?: string
  /** The kind of effect that suits the ability: those of the GM of that kind come first. */
  suggested?: EffectType | null
  /** For an ability that strikes several times, or for one that does not. */
  multiple?: boolean
}

/**
 * The effect of an action, or none (the hit lands without a picture). Those that suit the
 * ability come first, then the GM's own, then the ones that come with the app.
 */
export function EffectSelect({
  value,
  onChange,
  disabled,
  id,
  suggested = null,
  multiple = false,
}: EffectSelectProps) {
  const { t } = useTranslation()
  const effectName = useEffectName()
  const fallbackId = useId()
  const selectId = id ?? fallbackId
  const made = useCustomEffects() ?? []

  const choicesOf = (
    effects: readonly StudioEffect[],
    refOf: (id: string) => EffectRef,
    suiting: boolean,
  ): Choice[] =>
    effects
      // The one already chosen stays in the list, whatever it is.
      .filter((e) => e.multiple === multiple || refOf(e.id) === value)
      .filter((e) => (suggested !== null && e.type === suggested) === suiting)
      .map((e) => ({ ref: refOf(e.id), name: effectName(refOf(e.id)) }))
  const suits = [
    ...choicesOf(made, customEffectRef, true),
    ...choicesOf(READY_EFFECTS, readyEffectRef, true),
  ]
  const own = choicesOf(made, customEffectRef, false)
  const ready = choicesOf(READY_EFFECTS, readyEffectRef, false)
  const drawn = BUILTIN_EFFECTS.map((ref) => ({ ref, name: effectName(ref) }))
  // An effect deleted meanwhile still shows as chosen, so the select never lies.
  const missing =
    value !== null && ![...suits, ...own, ...ready, ...drawn].some((c) => c.ref === value)

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={selectId} className={LABEL}>
        {t('master.action.effect')}
      </label>
      <select
        id={selectId}
        className={SELECT}
        value={value ?? NONE}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === NONE ? null : (e.target.value as EffectRef))}
      >
        <option value={NONE}>{t('effects.none')}</option>
        <Choices label={t('effects.suggested')} choices={suits} />
        <Choices label={t('effects.custom')} choices={own} />
        <Choices label={t('effects.ready')} choices={ready} />
        <Choices label={t('effects.builtin')} choices={drawn} />
        {missing && <option value={value}>{effectName(value)}</option>}
      </select>
    </div>
  )
}

/** The symbol of what a `<select>` has chosen, inside the field: its options can only be text. */
function ChosenSymbol({ id, children }: { id: SymbolId | null; children: ReactNode }) {
  return (
    <div className={`relative ${id ? '[&>select]:pl-9' : ''}`}>
      {children}
      {id && (
        <GameSymbol
          id={id}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
        />
      )}
    </div>
  )
}

type ElementSelectProps<T extends EffectType> = {
  label: string
  /** The option for no element at all. */
  none: string
  options: readonly T[]
  value: T | null
  onChange: (value: T | null) => void
  className?: string
}

/** The element of an ability, or the type of an effect. */
export function ElementSelect<T extends EffectType>({
  label,
  none,
  options,
  value,
  onChange,
  className = '',
}: ElementSelectProps<T>) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <ChosenSymbol id={value}>
        <select
          id={id}
          className={SELECT}
          value={value ?? NONE}
          onChange={(e) => onChange(options.find((o) => o === e.target.value) ?? null)}
        >
          <option value={NONE}>{none}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {t(`elements.${option as EffectType}`)}
            </option>
          ))}
        </select>
      </ChosenSymbol>
    </div>
  )
}

type SegmentsProps<T extends string> = {
  label: string
  options: readonly { value: T | null; label: ReactNode }[]
  value: T | null
  onChange: (value: T | null) => void
  disabled?: boolean
}

/** One choice among a few, all in sight. */
function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: SegmentsProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap self-start rounded-md bg-slate-950 p-1 ring-1 ring-slate-700"
    >
      {options.map((option) => (
        <button
          key={option.value ?? 'none'}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:opacity-40 ${
            value === option.value
              ? // The symbols' own colours don't read on indigo.
                'bg-indigo-600 text-white [&_*]:text-white!'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** What the ability is in the rules, or nothing said. */
export function AbilityTypePicker({
  value,
  onChange,
}: {
  value: AbilityType | null
  onChange: (type: AbilityType | null) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-1">
      <span aria-hidden="true" className={LABEL}>
        {t('library.ability.type')}
      </span>
      <Segments
        label={t('library.ability.type')}
        value={value}
        onChange={onChange}
        options={[
          ...ABILITY_TYPES.map((type) => ({
            value: type,
            label: <GameTerm id={type}>{t(`abilityTypes.${type}`)}</GameTerm>,
          })),
          { value: null, label: t('abilityTypes.none') },
        ]}
      />
    </div>
  )
}

type KindPickerProps = {
  value: ActionKind | null
  onChange: (kind: ActionKind | null) => void
  /** Offers "statuses only" (a saved ability that changes no PV/PM). */
  allowNone?: boolean
  disabled?: boolean
}

/** Damage PV / heal PV / damage PM / restore PM, as a segmented control. */
export function KindPicker({ value, onChange, allowNone = false, disabled }: KindPickerProps) {
  const { t } = useTranslation()
  return (
    <Segments
      label={t('master.action.kind')}
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={[
        ...ACTION_KINDS.map((kind) => ({
          value: kind,
          label: <GameTerm id={KIND_SYMBOLS[kind]}>{t(`master.action.kinds.${kind}`)}</GameTerm>,
        })),
        ...(allowNone ? [{ value: null, label: t('master.action.kinds.none') }] : []),
      ]}
    />
  )
}

type KindSelectProps = {
  value: ActionKind
  onChange: (kind: ActionKind) => void
  label: string
  /** Hides PM kinds for a target without PM. */
  hasMp: boolean
}

/** Compact kind choice for one target's row. */
export function KindSelect({ value, onChange, label, hasMp }: KindSelectProps) {
  const { t } = useTranslation()
  const kinds = ACTION_KINDS.filter((k) => hasMp || (k !== 'mpDamage' && k !== 'mpRestore'))
  return (
    <ChosenSymbol id={KIND_SYMBOLS[value]}>
      <select
        aria-label={label}
        className={`${SELECT} w-auto pr-8`}
        value={value}
        onChange={(e) => onChange(e.target.value as ActionKind)}
      >
        {kinds.map((kind) => (
          <option key={kind} value={kind}>
            {t(`master.action.kinds.${kind}`)}
          </option>
        ))}
      </select>
    </ChosenSymbol>
  )
}

type StatusPickerProps = {
  value: readonly StatusId[]
  onToggle: (status: StatusId) => void
  disabled?: boolean
}

/** Statuses applied on impact, drawn with the badges the players see. */
export function StatusPicker({ value, onToggle, disabled }: StatusPickerProps) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('master.action.statuses')} className="flex flex-col gap-1">
      <span className={LABEL}>{t('master.action.statuses')}</span>
      <div className="flex flex-wrap gap-1.5">
        {STATUS_IDS.map((status) => {
          const on = value.includes(status)
          return (
            <button
              key={status}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => onToggle(status)}
              className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm transition focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:opacity-20 ${
                on
                  ? `bg-slate-800 ${STATUS_VISUALS[status].textColour}`
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span aria-hidden="true" className={on ? 'flex' : 'flex opacity-50 grayscale'}>
                <StatusIcon status={status} size={26} />
              </span>
              {t(`status.${status}`)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
