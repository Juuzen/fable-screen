import { Copy, Save, Square } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssets } from '@/app/library/assetHooks'
import { useShowDefaults } from '@/app/library/hooks'
import { saveLiveAudio } from '@/app/show/saveLiveAudio'
import { useBattleStore, useShowStore } from '@/app/store'
import {
  DEFAULT_SHOW_DEFAULTS,
  MAX_AMBIENT,
  resolveTrack,
  type AmbientInstance,
  type AssetId,
  type AssetMeta,
} from '@/domain'
import { Button } from '@/shared/ui/Button'

import { useSetAudio } from '../screen/useSetAudio'
import { AddTrack } from './AddTrack'
import { LoopFields, PausesFields, VolumeSlider } from './TrackFields'

const TITLE = 'text-xs font-medium tracking-wide text-slate-400 uppercase'

/** Four volumes: everything, music, ambient sounds, effects. */
function Channels() {
  const { t } = useTranslation()
  const levels = useBattleStore((s) => s.battle.presentation.audio)
  const setAudio = useSetAudio()
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-3">
      <VolumeSlider
        label={t('audio.channels.master')}
        value={levels.masterVolume}
        onChange={(masterVolume) => setAudio({ masterVolume })}
      />
      <VolumeSlider
        label={t('audio.channels.music')}
        value={levels.musicVolume}
        onChange={(musicVolume) => setAudio({ musicVolume })}
      />
      <VolumeSlider
        label={t('audio.channels.ambient')}
        value={levels.ambientVolume}
        onChange={(ambientVolume) => setAudio({ ambientVolume })}
      />
      <VolumeSlider
        label={t('audio.channels.sfx')}
        value={levels.sfxVolume}
        onChange={(sfxVolume) => setAudio({ sfxVolume })}
      />
    </div>
  )
}

type Library = { byId: ReadonlyMap<AssetId, AssetMeta>; defaultFade: number }

/** The music in progress, and the others the scene or the encounter offers. */
function MusicNow({ byId, defaultFade }: Library) {
  const { t } = useTranslation()
  const { mode, live, audio } = useShowStore((s) => s.show)
  const encounter = useBattleStore((s) => s.battle.audio)
  const dispatch = useShowStore((s) => s.dispatch)
  const { music } = audio
  const offered = (mode === 'battle' ? encounter : live?.audio)?.music ?? []
  const nameOf = (id: AssetId) => byId.get(id)?.name ?? t('assets.missing')

  return (
    <section aria-label={t('audio.music')} className="flex flex-col gap-2.5">
      <h3 className={TITLE}>{t('audio.music')}</h3>
      {offered.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {offered.map((track) => {
            const on = music !== null && music.linkId === track.linkId
            return (
              <button
                key={track.linkId}
                type="button"
                aria-pressed={on}
                onClick={() => !on && dispatch({ type: 'PLAY_MUSIC', track })}
                className={`h-8 max-w-full truncate rounded-md px-2.5 text-sm ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                  on
                    ? 'bg-indigo-500/20 text-white ring-indigo-400'
                    : 'bg-slate-950 text-slate-300 ring-slate-700 hover:bg-slate-800'
                }`}
              >
                {nameOf(track.assetId)}
              </button>
            )
          })}
        </div>
      )}
      {music ? (
        <div className="flex flex-col gap-2 rounded-lg bg-slate-950/60 p-3 ring-1 ring-slate-800">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100">
              {nameOf(music.assetId)}
            </span>
            <Button size="sm" onClick={() => dispatch({ type: 'PLAY_MUSIC', track: null })}>
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              {t('audio.stopMusic')}
            </Button>
          </div>
          <VolumeSlider
            label={t('audio.volume')}
            value={music.volume}
            onChange={(volume) => dispatch({ type: 'SET_MUSIC', changes: { volume } })}
          />
          <LoopFields
            value={music}
            onChange={(changes) => dispatch({ type: 'SET_MUSIC', changes })}
          />
        </div>
      ) : (
        <p className="text-sm text-slate-400">{t('audio.noMusic')}</p>
      )}
      <div>
        <AddTrack
          use="music"
          label={t('audio.playOther')}
          onAdd={(id) => {
            const asset = byId.get(id)
            if (asset) {
              dispatch({ type: 'PLAY_MUSIC', track: resolveTrack(id, asset, defaultFade) })
            }
          }}
        />
      </div>
    </section>
  )
}

function AmbientRow({ instance, name }: { instance: AmbientInstance; name: string }) {
  const { t } = useTranslation()
  const dispatch = useShowStore((s) => s.dispatch)
  const full = useShowStore((s) => s.show.audio.ambient.length >= MAX_AMBIENT)
  const { id, offset: _offset, seed: _seed, ...track } = instance
  return (
    <li
      aria-label={name}
      className="flex flex-col gap-2 rounded-lg bg-slate-950/60 p-3 ring-1 ring-slate-800"
    >
      <div className="flex items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-sm text-slate-100">{name}</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={full}
          aria-label={t('audio.duplicate', { name })}
          title={t('audio.duplicate', { name })}
          onClick={() =>
            dispatch({
              type: 'ADD_AMBIENT',
              id: crypto.randomUUID(),
              // The copy belongs to the moment, not to the scene.
              track: { ...track, linkId: null },
            })
          }
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('audio.stop', { name })}
          title={t('audio.stop', { name })}
          onClick={() => dispatch({ type: 'STOP_AMBIENT', id })}
        >
          <Square className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      <VolumeSlider
        label={t('audio.volume')}
        value={instance.volume}
        onChange={(volume) => dispatch({ type: 'SET_AMBIENT', id, changes: { volume } })}
      />
      <PausesFields
        value={instance.pauses}
        onChange={(pauses) => dispatch({ type: 'SET_AMBIENT', id, changes: { pauses } })}
      />
    </li>
  )
}

/** Writes the sound of the moment into the scene on air; gone at the next scene otherwise. */
function SaveInScene() {
  const { t } = useTranslation()
  const show = useShowStore((s) => s.show)
  const [saved, setSaved] = useState<unknown>(null)
  if (show.mode !== 'scene' || !show.live) return null
  return (
    <div className="flex flex-col gap-1.5 border-t border-slate-800 pt-3">
      <Button
        size="sm"
        className="self-start"
        onClick={() => void saveLiveAudio().then(() => setSaved(show.audio))}
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        {t('audio.save')}
      </Button>
      <p role="status" className="text-xs text-slate-400">
        {saved === show.audio ? t('audio.saved') : t('audio.saveHint')}
      </p>
    </div>
  )
}

/** Everything the players hear, changed live: channels, the music, each ambient sound. */
export function Mixer() {
  const { t } = useTranslation()
  const assets = useAssets('music') ?? []
  const byId = new Map(assets.map((a) => [a.id, a]))
  const defaultFade = (useShowDefaults() ?? DEFAULT_SHOW_DEFAULTS).musicFadeSeconds
  const ambient = useShowStore((s) => s.show.audio.ambient)
  const dispatch = useShowStore((s) => s.dispatch)

  return (
    <div className="flex flex-col gap-5">
      <Channels />
      <MusicNow byId={byId} defaultFade={defaultFade} />
      <section aria-label={t('audio.ambient')} className="flex flex-col gap-2.5">
        <h3 className={TITLE}>{t('audio.ambient')}</h3>
        {ambient.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {ambient.map((instance) => (
              <AmbientRow
                key={instance.id}
                instance={instance}
                name={byId.get(instance.assetId)?.name ?? t('assets.missing')}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">{t('audio.noAmbient')}</p>
        )}
        <div>
          <AddTrack
            use="ambient"
            label={t('audio.addAmbient')}
            disabled={ambient.length >= MAX_AMBIENT}
            onAdd={(id) => {
              const asset = byId.get(id)
              if (!asset) return
              dispatch({
                type: 'ADD_AMBIENT',
                id: crypto.randomUUID(),
                track: { ...resolveTrack(id, asset, defaultFade), pauses: null },
              })
            }}
          />
        </div>
      </section>
      <SaveInScene />
    </div>
  )
}
