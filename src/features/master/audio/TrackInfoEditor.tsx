import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useShowDefaults } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { DEFAULT_SHOW_DEFAULTS, MAX_TRACK_TAGS, type AssetMeta, type TrackInfo } from '@/domain'
import { TextField, Toggle } from '@/shared/ui/fields'

import { FADE_CHOICES } from '../scenes/secondsChoices'
import { SecondsSelect } from '../scenes/SecondsSelect'
import { LoopFields, VolumeSlider } from './TrackFields'

const tagsOf = (text: string) =>
  [...new Set(text.split(',').map((tag) => tag.trim().slice(0, 30)))]
    .filter(Boolean)
    .slice(0, MAX_TRACK_TAGS)

/** What a track of the library is for, and how it plays unless a scene says otherwise. */
export function TrackInfoEditor({ asset }: { asset: AssetMeta }) {
  const { t } = useTranslation()
  const defaults = useShowDefaults() ?? DEFAULT_SHOW_DEFAULTS
  const [tags, setTags] = useState(asset.track.tags.join(', '))
  const { track } = asset
  const set = (changes: Partial<TrackInfo>) => void library.updateTrack(asset.id, changes)
  return (
    <div className="flex basis-full flex-col gap-4 rounded-lg bg-slate-950/50 p-4 ring-1 ring-slate-800">
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {/* At least one stays on, or the track would be nowhere to be found. */}
        <Toggle
          label={t('audio.useMusic')}
          checked={track.music}
          disabled={track.music && !track.ambient}
          onChange={(music) => set({ music })}
        />
        <Toggle
          label={t('audio.useAmbient')}
          checked={track.ambient}
          disabled={track.ambient && !track.music}
          onChange={(ambient) => set({ ambient })}
        />
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <VolumeSlider
          label={t('audio.volume')}
          value={track.volume}
          onChange={(volume) => set({ volume })}
          className="w-48"
        />
        <SecondsSelect
          label={t('audio.fade')}
          value={track.fadeSeconds}
          choices={FADE_CHOICES}
          zeroLabel={t('sceneEditor.noFade')}
          defaultSeconds={defaults.musicFadeSeconds}
          onChange={(fadeSeconds) => set({ fadeSeconds })}
          className="w-56"
        />
      </div>
      <LoopFields value={track} onChange={set} />
      <TextField
        label={t('audio.tags')}
        placeholder={t('audio.tagsPlaceholder')}
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        onBlur={() => set({ tags: tagsOf(tags) })}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="max-w-md"
      />
    </div>
  )
}
