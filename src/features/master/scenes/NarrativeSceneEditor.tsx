import { Radio } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useShowDefaults } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { goLive } from '@/app/show/liveScene'
import { useShowStore } from '@/app/store'
import {
  DEFAULT_SHOW_DEFAULTS,
  MAX_SCENE_NAME,
  NarrativeSceneSchema,
  resolveLiveScene,
  type NarrativeScene as NarrativeSceneData,
} from '@/domain'
import { NarrativeScene, ScaledStage } from '@/features/display'
import { Button } from '@/shared/ui/Button'
import { TextField } from '@/shared/ui/fields'

import { SELECT } from '../action/pickers'
import { AssetPicker } from '../assets/AssetPicker'
import { useAutosave } from '../library/useAutosave'
import { SaveIndicator } from '../library/SaveIndicator'
import { DeleteSceneButton } from './DeleteSceneButton'

/** Crossfade choices offered for a scene, in seconds; "" = the default of the settings. */
const TRANSITIONS = [0, 0.5, 1, 1.5, 2, 3, 5, 8] as const
const DEFAULT = ''

type Props = {
  scene: NarrativeSceneData
  autoFocusName?: boolean
  onDeleted: () => void
}

/**
 * A narrative scene: its name, its picture (image, animated GIF or looping video) and how it
 * crossfades in. Saves by itself; the preview beside it is what the players would see.
 */
export function NarrativeSceneEditor({ scene, autoFocusName, onDeleted }: Props) {
  const { t } = useTranslation()
  const transitionId = useId()
  const defaults = useShowDefaults() ?? DEFAULT_SHOW_DEFAULTS
  const [draft, setDraft] = useState(() => ({
    name: scene.name,
    media: scene.media,
    transitionSeconds: scene.transitionSeconds,
  }))
  const set = (changes: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...changes }))
  // A file deleted from the library is cleared here too.
  const file = scene.media?.assetId ?? null
  const [seenFile, setSeenFile] = useState(file)
  if (seenFile !== file) {
    setSeenFile(file)
    set({ media: scene.media })
  }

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
                media: assetId ? { assetId, videoAudio: draft.media?.videoAudio ?? false } : null,
              })
            }
          />
          <p className="max-w-prose text-sm text-slate-400">{t('sceneEditor.pictureHint')}</p>
        </section>

        <section className="flex flex-col gap-2 border-t border-slate-800 pt-6">
          <label
            htmlFor={transitionId}
            className="text-xs font-medium tracking-wide text-slate-400 uppercase"
          >
            {t('sceneEditor.transition')}
          </label>
          <select
            id={transitionId}
            className={`${SELECT} max-w-xs`}
            value={draft.transitionSeconds === null ? DEFAULT : String(draft.transitionSeconds)}
            onChange={(e) =>
              set({ transitionSeconds: e.target.value === DEFAULT ? null : Number(e.target.value) })
            }
          >
            <option value={DEFAULT}>
              {t('sceneEditor.transitionDefault', { seconds: defaults.transitionSeconds })}
            </option>
            {TRANSITIONS.map((s) => (
              <option key={s} value={String(s)}>
                {s === 0 ? t('sceneEditor.cut') : t('sceneEditor.seconds', { seconds: s })}
              </option>
            ))}
          </select>
          <p className="max-w-prose text-sm text-slate-400">{t('sceneEditor.transitionHint')}</p>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <SaveIndicator status={status} />
          <DeleteSceneButton scene={scene} onDeleted={onDeleted} />
        </footer>
      </div>

      <aside className="flex flex-col gap-3 @4xl:sticky @4xl:top-22">
        <div aria-hidden="true" className="pointer-events-none rounded-lg ring-1 ring-slate-700">
          <ScaledStage>
            <NarrativeScene scene={preview} />
          </ScaledStage>
        </div>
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
