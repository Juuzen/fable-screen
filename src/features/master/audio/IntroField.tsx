import { useTranslation } from 'react-i18next'

import { useAssetMeta } from '@/app/library/assetHooks'
import type { IntroLink } from '@/domain'

import { AssetPicker } from '../assets/AssetPicker'
import { FADE_CHOICES } from '../scenes/secondsChoices'
import { SecondsSelect } from '../scenes/SecondsSelect'
import { VolumeSlider } from './TrackFields'

/** The track that opens an encounter, played whole before its music. */
export function IntroField({
  intro,
  defaultFade,
  onChange,
}: {
  intro: IntroLink | null
  defaultFade: number
  onChange: (intro: IntroLink | null) => void
}) {
  const { t } = useTranslation()
  const asset = useAssetMeta(intro?.assetId ?? null)
  return (
    <div className="flex flex-col gap-3">
      <AssetPicker
        role="music"
        label={t('audio.intro')}
        value={intro?.assetId ?? null}
        onChange={(assetId) =>
          onChange(assetId ? { volume: 100, fadeSeconds: null, ...intro, assetId } : null)
        }
      />
      <p className="max-w-prose text-sm text-slate-400">{t('audio.introHint')}</p>
      {intro && asset && asset.durationMs === null && (
        <p className="max-w-prose text-sm text-amber-300">{t('audio.introNoLength')}</p>
      )}
      {intro && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <VolumeSlider
            label={t('audio.introVolume')}
            value={intro.volume}
            onChange={(volume) => onChange({ ...intro, volume })}
            className="w-48"
          />
          <SecondsSelect
            label={t('audio.introFade')}
            value={intro.fadeSeconds}
            choices={FADE_CHOICES}
            zeroLabel={t('sceneEditor.noFade')}
            defaultSeconds={asset?.track.fadeSeconds ?? defaultFade}
            onChange={(fadeSeconds) => onChange({ ...intro, fadeSeconds })}
            className="w-64"
          />
        </div>
      )}
    </div>
  )
}
