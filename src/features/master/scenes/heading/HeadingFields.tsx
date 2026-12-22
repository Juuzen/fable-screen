import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { TEXT_ANCHORS, type HeadingLook, type HeadingPlace } from '@/domain'
import { Slider } from '@/shared/ui/fields'

import { FontSelect } from '../../fonts/FontSelect'

const LABEL = 'text-xs font-medium tracking-wide text-slate-400 uppercase'
const SIZE_RANGE = { min: 24, max: 240 }

/** The nine ready-made spots, laid out as on the screen. None is on when placed freely. */
export function PlaceGrid({
  value,
  onChange,
}: {
  value: HeadingPlace
  onChange: (place: HeadingPlace) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className={LABEL}>
        {t('heading.place')}
      </span>
      <div
        role="group"
        aria-labelledby={id}
        className="grid w-40 grid-cols-3 gap-1 rounded-md bg-slate-950 p-1.5 ring-1 ring-slate-700"
      >
        {TEXT_ANCHORS.map((anchor) => {
          const on = value.position === null && value.anchor === anchor
          return (
            <button
              key={anchor}
              type="button"
              aria-pressed={on}
              aria-label={t(`heading.anchors.${anchor}`)}
              title={t(`heading.anchors.${anchor}`)}
              onClick={() => onChange({ anchor, position: null })}
              className={`flex h-7 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                on ? 'bg-indigo-500' : 'bg-slate-800 hover:bg-slate-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-0.5 w-4 rounded-full ${on ? 'bg-white' : 'bg-slate-500'}`}
              />
            </button>
          )
        })}
      </div>
    </div>
  )
}

type Style = Pick<HeadingLook, 'fontId' | 'sizePx' | 'color'>

/** Font, size and colour of the title; the subtitle follows. */
export function HeadingStyleFields({
  value,
  onChange,
}: {
  value: Style
  onChange: (changes: Partial<Style>) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className="grid items-start gap-4 sm:grid-cols-[1fr_1fr_auto]">
      <FontSelect
        label={t('texts.style.font')}
        value={value.fontId}
        onChange={(fontId) => onChange({ fontId })}
      />
      <Slider
        label={t('texts.style.size')}
        value={value.sizePx}
        {...SIZE_RANGE}
        step={2}
        format={(px) => t('texts.style.px', { px })}
        onChange={(sizePx) => onChange({ sizePx })}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className={LABEL}>
          {t('texts.style.color')}
        </label>
        <input
          id={id}
          type="color"
          value={value.color}
          onChange={(e) => onChange({ color: e.target.value })}
          className="h-10 w-12 cursor-pointer rounded-md border border-slate-600 bg-slate-950 p-1"
        />
      </div>
    </div>
  )
}
