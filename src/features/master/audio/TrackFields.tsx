import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { DEFAULT_PAUSES, MAX_PAUSE_SECONDS, MAX_VOLUME, type Pauses } from '@/domain'
import { NumberField, Slider, Toggle } from '@/shared/ui/fields'

export function VolumeSlider({
  label,
  value,
  onChange,
  className,
}: {
  label: string
  value: number
  onChange: (volume: number) => void
  className?: string
}) {
  return (
    <Slider
      label={label}
      min={0}
      max={MAX_VOLUME}
      value={value}
      format={(v) => `${v}%`}
      onChange={onChange}
      className={className}
    />
  )
}

/** A number typed freely, taken when it makes sense and put back otherwise on leaving. */
function Seconds({
  label,
  value,
  empty,
  onCommit,
}: {
  label: string
  value: number | null
  /** What an empty field stands for (e.g. "end"). */
  empty?: string
  onCommit: (seconds: number | null) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <NumberField
      label={label}
      className="w-24"
      value={draft ?? (value === null ? '' : String(value))}
      placeholder={empty}
      step={0.1}
      onValueChange={(text) => {
        setDraft(text)
        const seconds = Number(text)
        if (text.trim() === '') {
          if (empty !== undefined) onCommit(null)
        } else if (Number.isFinite(seconds) && seconds >= 0) onCommit(seconds)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

type Loop = { loop: boolean; loopStart: number; loopEnd: number | null }

/** Loop on or off, and where: the track plays from 0, then repeats between the two points. */
export function LoopFields({
  value,
  onChange,
}: {
  value: Loop
  onChange: (changes: Partial<Loop>) => void
}) {
  const { t } = useTranslation()
  const wrong = value.loopEnd !== null && value.loopEnd <= value.loopStart
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <div className="pb-2">
        <Toggle
          label={t('audio.loop')}
          checked={value.loop}
          onChange={(loop) => onChange({ loop })}
        />
      </div>
      {value.loop && (
        <>
          <Seconds
            label={t('audio.loopStart')}
            value={value.loopStart}
            onCommit={(s) => onChange({ loopStart: s ?? 0 })}
          />
          <Seconds
            label={t('audio.loopEnd')}
            value={value.loopEnd}
            empty={t('audio.loopEndOfFile')}
            onCommit={(loopEnd) => onChange({ loopEnd })}
          />
          {wrong && <p className="basis-full text-xs text-warning-ink">{t('audio.loopWrong')}</p>}
        </>
      )}
    </div>
  )
}

/** Now and then instead of over and over: a random pause between one time and the next. */
export function PausesFields({
  value,
  onChange,
}: {
  value: Pauses | null
  onChange: (pauses: Pauses | null) => void
}) {
  const { t } = useTranslation()
  const set = (changes: Partial<Pauses>) => {
    const next = { ...(value ?? DEFAULT_PAUSES), ...changes }
    const min = Math.min(next.min, MAX_PAUSE_SECONDS)
    const max = Math.min(next.max, MAX_PAUSE_SECONDS)
    // The bound the GM is typing wins; the other one follows it.
    onChange(
      changes.min !== undefined
        ? { min, max: Math.max(min, max) }
        : { min: Math.min(min, max), max },
    )
  }
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <div className="pb-2">
        <Toggle
          label={t('audio.pauses')}
          checked={value !== null}
          onChange={(on) => onChange(on ? DEFAULT_PAUSES : null)}
        />
      </div>
      {value && (
        <>
          <Seconds
            label={t('audio.pauseMin')}
            value={value.min}
            onCommit={(min) => min !== null && set({ min })}
          />
          <Seconds
            label={t('audio.pauseMax')}
            value={value.max}
            onCommit={(max) => max !== null && set({ max })}
          />
        </>
      )}
    </div>
  )
}
