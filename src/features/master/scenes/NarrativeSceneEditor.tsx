import { Radio } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssetMeta } from '@/app/library/assetHooks'
import { useShowDefaults } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { goLive } from '@/app/show/liveScene'
import { useShowStore } from '@/app/store'
import {
  DEFAULT_FRAMING,
  DEFAULT_SHOW_DEFAULTS,
  HEADING_ID,
  MAX_SCENE_NAME,
  NarrativeSceneSchema,
  resolveLiveScene,
  type NarrativeScene as NarrativeSceneData,
} from '@/domain'
import { Button } from '@/shared/ui/Button'
import { TextField, Toggle } from '@/shared/ui/fields'

import { AssetPicker } from '../assets/AssetPicker'
import { useAutosave } from '../library/useAutosave'
import { SaveIndicator } from '../library/SaveIndicator'
import { FramingEditor } from './framing/FramingEditor'
import { HeadingSection } from './heading/HeadingSection'
import { SceneActions } from './SceneActions'
import { FADE_CHOICES, PICTURE_FADE_CHOICES } from './secondsChoices'
import { SecondsSelect } from './SecondsSelect'
import { TextsSection } from './texts/TextsSection'
import { TextStage } from './texts/TextStage'

type Props = {
  scene: NarrativeSceneData
  autoFocusName?: boolean
  onDeleted: () => void
}

/**
 * A narrative scene: its name, its picture (image, animated GIF or looping video), how it
 * crossfades in, its texts and its music with its fade. Saves by itself; the stage beside it
 * is what the players would see, and where the texts are placed.
 */
export function NarrativeSceneEditor({ scene, autoFocusName, onDeleted }: Props) {
  const { t } = useTranslation()
  const defaults = useShowDefaults() ?? DEFAULT_SHOW_DEFAULTS
  const [draft, setDraft] = useState(() => ({
    name: scene.name,
    media: scene.media,
    heading: scene.heading,
    fadeSeconds: scene.fadeSeconds,
    audio: scene.audio,
    texts: scene.texts,
  }))
  const [textId, setTextId] = useState<string | null>(() => scene.texts[0]?.id ?? null)
  const set = (changes: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...changes }))
  const setAudio = (changes: Partial<typeof draft.audio>) =>
    setDraft((d) => ({ ...d, audio: { ...d.audio, ...changes } }))
  // A file deleted from the library is cleared here too.
  const file = scene.media?.assetId ?? null
  const [seenFile, setSeenFile] = useState(file)
  if (seenFile !== file) {
    setSeenFile(file)
    set({ media: scene.media })
  }
  const track = scene.audio.assetId
  const [seenTrack, setSeenTrack] = useState(track)
  if (seenTrack !== track) {
    setSeenTrack(track)
    setAudio({ assetId: track })
  }
  const isVideo = useAssetMeta(draft.media?.assetId ?? null)?.kind === 'video'
  const videoSound = isVideo && (draft.media?.videoAudio ?? false)
  // The fade only matters when there is something to hear.
  const audible = draft.audio.assetId !== null || videoSound

  const parsed = NarrativeSceneSchema.safeParse({ ...scene, ...draft, updatedAt: 0 })
  const status = useAutosave(parsed.success ? parsed.data : null, library.saveScene)
  const nameMissing = draft.name.trim() === ''
  const preview = useMemo(
    () => resolveLiveScene({ ...scene, ...draft }, defaults),
    [scene, draft, defaults],
  )
  const onAir = useShowStore((s) => s.show.mode === 'scene' && s.show.live?.sceneId === scene.id)

  return (
    <article
      aria-label={scene.name}
      className="grid items-start gap-8 @4xl:grid-cols-[minmax(0,1fr)_minmax(20rem,28rem)]"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-1">
          <TextField
            label={t('sceneEditor.name')}
            placeholder={t('sceneEditor.namePlaceholder')}
            value={draft.name}
            maxLength={MAX_SCENE_NAME}
            autoFocus={autoFocusName}
            onFocus={(e) => autoFocusName && e.currentTarget.select()}
            onChange={(e) => set({ name: e.target.value })}
            aria-invalid={nameMissing || undefined}
            className="[&_input]:font-display [&_input]:h-12 [&_input]:text-xl [&_input]:font-semibold"
          />
          {nameMissing && <p className="text-xs text-rose-300">{t('scenes.errors.name')}</p>}
        </div>

        <section className="flex flex-col gap-3 border-t border-slate-800 pt-6">
          <AssetPicker
            role="background"
            label={t('sceneEditor.picture')}
            value={draft.media?.assetId ?? null}
            onChange={(assetId) =>
              set({
                media: assetId
                  ? {
                      assetId,
                      videoAudio: draft.media?.videoAudio ?? false,
                      framing: DEFAULT_FRAMING, // a framing suits one picture only
                    }
                  : null,
              })
            }
          />
          {draft.media && (
            <FramingEditor
              sceneName={draft.name}
              media={draft.media}
              onChange={(framing) => draft.media && set({ media: { ...draft.media, framing } })}
            />
          )}
          <p className="max-w-prose text-sm text-slate-400">{t('sceneEditor.pictureHint')}</p>
        </section>

        <section className="flex flex-col gap-2 border-t border-slate-800 pt-6">
          <SecondsSelect
            label={t('sceneEditor.transition')}
            value={draft.fadeSeconds}
            onChange={(fadeSeconds) => set({ fadeSeconds })}
            choices={PICTURE_FADE_CHOICES}
            zeroLabel={t('sceneEditor.cut')}
            defaultSeconds={defaults.fadeSeconds}
            className="max-w-xs"
          />
          <p className="max-w-prose text-sm text-slate-400">{t('sceneEditor.transitionHint')}</p>
        </section>

        <HeadingSection
          sceneId={scene.id}
          heading={draft.heading}
          defaults={defaults.heading}
          onChange={(heading) => set({ heading })}
        />

        <TextsSection
          sceneId={scene.id}
          texts={draft.texts}
          selectedId={textId}
          onSelect={setTextId}
          onChange={(texts) => set({ texts })}
        />

        <section
          aria-labelledby={`music-${scene.id}`}
          className="flex flex-col gap-4 border-t border-slate-800 pt-6"
        >
          <h3 id={`music-${scene.id}`} className="font-display text-lg font-semibold tracking-wide">
            {t('sceneEditor.audio')}
          </h3>
          <div className="flex flex-col gap-1.5">
            <AssetPicker
              role="music"
              label={t('sceneEditor.music')}
              value={draft.audio.assetId}
              onChange={(assetId) => setAudio({ assetId })}
            />
            <p className="max-w-prose text-sm text-slate-400">{t('sceneEditor.musicHint')}</p>
          </div>
          {isVideo && draft.media && (
            <Toggle
              label={t('sceneEditor.videoSound')}
              description={t('sceneEditor.videoSoundHint')}
              checked={draft.media.videoAudio}
              onChange={(videoAudio) =>
                draft.media && set({ media: { ...draft.media, videoAudio } })
              }
            />
          )}
          {audible && (
            <div className="flex flex-col gap-2">
              <SecondsSelect
                label={t('sceneEditor.musicFade')}
                value={draft.audio.fadeSeconds}
                onChange={(fadeSeconds) => setAudio({ fadeSeconds })}
                choices={FADE_CHOICES}
                zeroLabel={t('sceneEditor.noFade')}
                defaultSeconds={defaults.musicFadeSeconds}
                className="max-w-xs"
              />
              <p className="max-w-prose text-sm text-slate-400">{t('sceneEditor.musicFadeHint')}</p>
            </div>
          )}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <SaveIndicator status={status} />
          <SceneActions scene={scene} onDeleted={onDeleted} />
        </footer>
      </div>

      <aside className="flex flex-col gap-3 @4xl:sticky @4xl:top-22">
        <TextStage
          scene={preview}
          texts={draft.texts}
          selectedId={textId}
          onSelect={setTextId}
          onMove={(id, position) =>
            set(
              id === HEADING_ID
                ? {
                    heading: {
                      ...draft.heading,
                      place: {
                        ...(draft.heading.place ?? defaults.heading.place),
                        position,
                      },
                    },
                  }
                : { texts: draft.texts.map((x) => (x.id === id ? { ...x, position } : x)) },
            )
          }
        />
        <Button
          variant="primary"
          className="h-11"
          disabled={onAir || !parsed.success}
          onClick={() => void goLive(scene.id)}
        >
          <Radio className="h-4 w-4" aria-hidden="true" />
          {onAir ? t('stage.preview.alreadyOnAir') : t('stage.preview.goLive')}
        </Button>
        {onAir && <p className="text-sm text-slate-400">{t('sceneEditor.liveHint')}</p>}
      </aside>
    </article>
  )
}
