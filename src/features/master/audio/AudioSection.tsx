import { ChevronDown, Repeat2, Star, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssets } from '@/app/library/assetHooks'
import {
  MAX_AMBIENT,
  resolveTrack,
  type AmbientLink,
  type AssetMeta,
  type MusicLink,
  type SceneAudio,
  type TrackSettings,
} from '@/domain'
import { Button } from '@/shared/ui/Button'

import { PreviewButton } from '../assets/AssetPicker'
import { FADE_CHOICES } from '../scenes/secondsChoices'
import { SecondsSelect } from '../scenes/SecondsSelect'
import { AddAsset } from '../assets/AddAsset'
import { LoopFields, PausesFields, VolumeSlider } from './TrackFields'

type RowProps<L extends MusicLink> = {
  link: L
  asset: AssetMeta | undefined
  defaultFade: number
  onChange: (link: L) => void
  onRemove: () => void
}

/** One track of the scene. Its settings start from the library's; the ones changed here are its own. */
function TrackRow<L extends MusicLink | AmbientLink>({
  link,
  asset,
  defaultFade,
  onChange,
  onRemove,
  star,
}: RowProps<L> & {
  /** Music only: whether it starts by itself, and the way to change it. */
  star?: { on: boolean; toggle: () => void }
}) {
  const { t } = useTranslation()
  const panel = useId()
  const [open, setOpen] = useState(false)
  const name = asset?.name ?? t('assets.missing')
  const set = (changes: Partial<TrackSettings>) =>
    onChange({ ...link, settings: { ...link.settings, ...changes } })
  const track = asset && resolveTrack(asset.id, asset, defaultFade, link)
  const pauses = 'pauses' in link ? link.pauses : undefined
  const setPauses = (next: AmbientLink['pauses']) => onChange({ ...link, pauses: next })

  return (
    <li
      aria-label={name}
      className="flex flex-col gap-3 rounded-lg bg-slate-900/60 p-2.5 ring-1 ring-slate-800"
    >
      <div className="flex items-center gap-1.5">
        {star && (
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={star.on}
            aria-label={t('audio.startsWith', { name })}
            title={t('audio.startsWithHint')}
            onClick={star.toggle}
          >
            <Star
              className={`h-4 w-4 ${star.on ? 'fill-amber-300 text-amber-300' : ''}`}
              aria-hidden="true"
            />
          </Button>
        )}
        {asset && <PreviewButton asset={asset} />}
        <span
          className={`min-w-0 flex-1 truncate text-sm ${asset ? 'text-slate-100' : 'text-slate-400'}`}
        >
          {name}
        </span>
        {track && (
          <VolumeSlider
            label={t('audio.volume')}
            value={track.volume}
            onChange={(volume) => set({ volume })}
            className="w-32"
          />
        )}
        {track && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={open}
            aria-controls={panel}
            aria-label={t('audio.settingsOf', { name })}
            title={t('audio.settings')}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="hover:text-rose-300"
          aria-label={t('audio.remove', { name })}
          title={t('audio.remove', { name })}
          onClick={onRemove}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      {open && track && (
        <div id={panel} className="flex flex-col gap-3 border-t border-slate-800 px-1 pt-3">
          {pauses !== undefined && <PausesFields value={pauses} onChange={setPauses} />}
          {!pauses && <LoopFields value={track} onChange={set} />}
          <SecondsSelect
            label={t('audio.fade')}
            value={link.settings.fadeSeconds ?? null}
            choices={FADE_CHOICES}
            zeroLabel={t('sceneEditor.noFade')}
            defaultSeconds={asset.track.fadeSeconds ?? defaultFade}
            onChange={(fadeSeconds) => set({ fadeSeconds: fadeSeconds ?? undefined })}
            className="w-56"
          />
          {Object.keys(link.settings).length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => onChange({ ...link, settings: {} })}
            >
              <Repeat2 className="h-4 w-4" aria-hidden="true" />
              {t('audio.asInLibrary')}
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

type Props = {
  audio: SceneAudio
  defaultFade: number
  onChange: (audio: SceneAudio) => void
}

const LIST_TITLE = 'text-xs font-medium tracking-wide text-slate-400 uppercase'

/** The sound of a scene or an encounter: the music to pick from, and the ambient sounds. */
export function AudioSection({ audio, defaultFade, onChange }: Props) {
  const { t } = useTranslation()
  const assets = useAssets('music')
  const byId = new Map(assets?.map((a) => [a.id, a]))
  const set = (changes: Partial<SceneAudio>) => onChange({ ...audio, ...changes })
  if (!assets) return null
  const replace = <L extends MusicLink>(links: readonly L[], next: L) =>
    links.map((l) => (l.id === next.id ? next : l))

  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t('audio.music')} className="flex flex-col gap-2">
        <h4 className={LIST_TITLE}>{t('audio.music')}</h4>
        <p className="max-w-prose text-sm text-slate-400">{t('audio.musicHint')}</p>
        {audio.music.length > 0 && (
          <ul className="flex flex-col gap-2">
            {audio.music.map((link) => {
              const on = link.id === audio.defaultMusicId
              return (
                <TrackRow
                  key={link.id}
                  link={link}
                  asset={byId.get(link.assetId)}
                  defaultFade={defaultFade}
                  star={{ on, toggle: () => set({ defaultMusicId: on ? null : link.id }) }}
                  onChange={(next) => set({ music: replace(audio.music, next) })}
                  onRemove={() =>
                    set({
                      music: audio.music.filter((l) => l.id !== link.id),
                      defaultMusicId: on ? null : audio.defaultMusicId,
                    })
                  }
                />
              )
            })}
          </ul>
        )}
        <div>
          <AddAsset
            role="music"
            use="music"
            label={t('audio.addMusic')}
            onAdd={(assetId) => {
              const id = crypto.randomUUID()
              // The first one starts by itself: that is what a scene with one track wants.
              set({
                music: [...audio.music, { id, assetId, settings: {} }],
                defaultMusicId: audio.music.length === 0 ? id : audio.defaultMusicId,
              })
            }}
          />
        </div>
      </section>

      <section aria-label={t('audio.ambient')} className="flex flex-col gap-2">
        <h4 className={LIST_TITLE}>{t('audio.ambient')}</h4>
        <p className="max-w-prose text-sm text-slate-400">{t('audio.ambientHint')}</p>
        {audio.ambient.length > 0 && (
          <ul className="flex flex-col gap-2">
            {audio.ambient.map((link) => (
              <TrackRow
                key={link.id}
                link={link}
                asset={byId.get(link.assetId)}
                defaultFade={defaultFade}
                onChange={(next) => set({ ambient: replace(audio.ambient, next) })}
                onRemove={() => set({ ambient: audio.ambient.filter((l) => l.id !== link.id) })}
              />
            ))}
          </ul>
        )}
        <div>
          <AddAsset
            role="music"
            use="ambient"
            label={t('audio.addAmbient')}
            disabled={audio.ambient.length >= MAX_AMBIENT}
            onAdd={(assetId) =>
              set({
                ambient: [
                  ...audio.ambient,
                  { id: crypto.randomUUID(), assetId, settings: {}, pauses: null },
                ],
              })
            }
          />
        </div>
      </section>
    </div>
  )
}
