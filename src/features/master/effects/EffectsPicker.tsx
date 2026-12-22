import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useAssets } from '@/app/library/assetHooks'
import {
  AMBIENT_EFFECTS,
  ambientAssetId,
  ambientAssetRef,
  ambientName,
  ambientRef,
  type AmbientRef,
  type SceneEffect,
} from '@/domain'
import { Button } from '@/shared/ui/Button'
import { Slider } from '@/shared/ui/fields'

import { AddAsset } from '../assets/AddAsset'

type Props = {
  effects: readonly SceneEffect[]
  /** Puts one on, changes its opacity, or takes it off (null). */
  onSet: (effect: AmbientRef, opacity: number | null) => void
}

/** The effects over a picture: one press puts one on or off; those on have their opacity. */
export function EffectsPicker({ effects, onSet }: Props) {
  const { t } = useTranslation()
  const videos = useAssets('overlay') ?? []
  const nameOf = (ref: AmbientRef) => {
    const name = ambientName(ref)
    if (name) return t(`ambience.names.${name}`)
    return videos.find((v) => v.id === ambientAssetId(ref))?.name ?? t('assets.missing')
  }
  const isOn = (ref: AmbientRef) => effects.some((e) => e.effect === ref)

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t('ambience.title')} className="flex flex-wrap gap-1.5">
        {AMBIENT_EFFECTS.map((name) => {
          const ref = ambientRef(name)
          const on = isOn(ref)
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              onClick={() => onSet(ref, on ? null : 100)}
              className={`h-8 rounded-md px-2.5 text-sm ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
                on
                  ? 'bg-indigo-500/20 text-white ring-indigo-400'
                  : 'bg-slate-950 text-slate-300 ring-slate-700 hover:bg-slate-800'
              }`}
            >
              {t(`ambience.names.${name}`)}
            </button>
          )
        })}
      </div>
      {effects.length > 0 && (
        <ul aria-label={t('ambience.on')} className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {effects.map(({ effect, opacity }) => (
            <li key={effect} className="flex items-end gap-1">
              <Slider
                label={nameOf(effect)}
                min={1}
                max={100}
                value={opacity}
                format={(v) => `${v}%`}
                onChange={(next) => onSet(effect, next)}
                className="min-w-0 flex-1"
              />
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('ambience.remove', { name: nameOf(effect) })}
                title={t('ambience.remove', { name: nameOf(effect) })}
                onClick={() => onSet(effect, null)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <AddAsset
          role="overlay"
          label={t('ambience.addVideo')}
          onAdd={(id) => onSet(ambientAssetRef(id), 100)}
        />
      </div>
    </div>
  )
}
