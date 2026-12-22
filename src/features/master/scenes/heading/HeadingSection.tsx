import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import {
  HEADING_STAYS,
  MAX_TEXT_LENGTH,
  type Heading,
  type HeadingLook,
  type HeadingStay,
} from '@/domain'
import { Button } from '@/shared/ui/Button'
import { TextField, Toggle } from '@/shared/ui/fields'

import { SELECT } from '../../action/pickers'
import { PICTURE_FADE_CHOICES } from '../secondsChoices'
import { SecondsSelect } from '../SecondsSelect'
import { AUTO_HIDE_CHOICES } from '../texts/textPlacement'
import { HeadingStyleFields, PlaceGrid } from './HeadingFields'

const DELAY_CHOICES = [0, 0.5, 1, 2, 3, 5, 8, 10, 15] as const

type Props = {
  sceneId: string
  heading: Heading
  defaults: HeadingLook
  onChange: (heading: Heading) => void
}

/** Title and subtitle of the scene: words first; the rest shows once there is something to read. */
export function HeadingSection({ sceneId, heading, defaults, onChange }: Props) {
  const { t } = useTranslation()
  const stayId = useId()
  const set = (changes: Partial<Heading>) => onChange({ ...heading, ...changes })
  const written = heading.title.trim() !== '' || heading.subtitle.trim() !== ''
  const ownStyle = heading.fontId !== null || heading.sizePx !== null || heading.color !== null
  const style = {
    fontId: heading.fontId ?? defaults.fontId,
    sizePx: heading.sizePx ?? defaults.sizePx,
    color: heading.color ?? defaults.color,
  }

  return (
    <section
      aria-labelledby={`heading-${sceneId}`}
      className="flex flex-col gap-4 border-t border-slate-800 pt-6"
    >
      <h3 id={`heading-${sceneId}`} className="font-display text-lg font-semibold tracking-wide">
        {t('heading.title')}
      </h3>
      <p className="max-w-prose text-sm text-slate-400">{t('heading.hint')}</p>
      <TextField
        label={t('heading.name')}
        placeholder={t('heading.namePlaceholder')}
        maxLength={MAX_TEXT_LENGTH}
        value={heading.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <TextField
        label={t('heading.subtitle')}
        placeholder={t('heading.subtitlePlaceholder')}
        maxLength={MAX_TEXT_LENGTH}
        value={heading.subtitle}
        onChange={(e) => set({ subtitle: e.target.value })}
      />

      {written && (
        <>
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            <div className="flex flex-col items-start gap-2">
              <PlaceGrid
                value={heading.place ?? defaults.place}
                onChange={(place) => set({ place })}
              />
              {heading.place && (
                <Button size="sm" variant="ghost" onClick={() => set({ place: null })}>
                  {t('heading.defaultPlace')}
                </Button>
              )}
              <p className="text-xs text-slate-400">
                {heading.place?.position ? t('heading.free') : t('heading.freeHint')}
              </p>
            </div>
            <div className="grid min-w-56 flex-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={stayId}
                  className="text-xs font-medium tracking-wide text-slate-400 uppercase"
                >
                  {t('heading.stay')}
                </label>
                <select
                  id={stayId}
                  className={SELECT}
                  value={heading.stay}
                  onChange={(e) => set({ stay: e.target.value as HeadingStay })}
                >
                  {HEADING_STAYS.map((stay) => (
                    <option key={stay} value={stay}>
                      {t(`heading.stays.${stay}`)}
                    </option>
                  ))}
                </select>
              </div>
              {heading.stay === 'timed' && (
                <SecondsSelect
                  label={t('heading.staySeconds')}
                  value={heading.staySeconds}
                  choices={AUTO_HIDE_CHOICES}
                  zeroLabel=""
                  onChange={(s) => set({ staySeconds: s ?? heading.staySeconds })}
                />
              )}
              {heading.stay !== 'manual' && (
                <SecondsSelect
                  label={t('heading.delay')}
                  value={heading.delaySeconds}
                  choices={DELAY_CHOICES}
                  zeroLabel={t('heading.delayNone')}
                  onChange={(s) => set({ delaySeconds: s ?? 0 })}
                />
              )}
              <SecondsSelect
                label={t('heading.fade')}
                value={heading.fadeSeconds}
                choices={PICTURE_FADE_CHOICES}
                zeroLabel={t('heading.noFade')}
                defaultSeconds={defaults.fadeSeconds}
                onChange={(fadeSeconds) => set({ fadeSeconds })}
              />
            </div>
          </div>
          <Toggle
            label={t('heading.ownStyle')}
            description={t('heading.ownStyleHint')}
            checked={ownStyle}
            onChange={(on) => set(on ? style : { fontId: null, sizePx: null, color: null })}
          />
          {ownStyle && <HeadingStyleFields value={style} onChange={set} />}
        </>
      )}
    </section>
  )
}
