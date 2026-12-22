import { Music, Pencil, Radio, Swords } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useAssetMeta } from '@/app/library/assetHooks'
import { useShowDefaults, useUnits } from '@/app/library/hooks'
import { goLive } from '@/app/show/liveScene'
import { useBattleActions, useBattleStore, useShowStore } from '@/app/store'
import {
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type Encounter,
  type NarrativeScene as NarrativeSceneData,
  type Scene,
  type Unit,
  type UnitId,
} from '@/domain'
import {
  BattleScene as BattleStage,
  NarrativeScene,
  AmbienceLayer,
  HeadingText,
  OverlayText,
  SceneEditingContext,
  ScaledStage,
} from '@/features/display'
import { Button } from '@/shared/ui/Button'

import { previewBattle } from '../scenes/layout/previewBattle'
import { LoadSceneButton } from '../scenes/LoadSceneButton'
import { scenePath } from '../shell/sections'
import { useRegia } from './regiaStore'

const PREVIEW_TIMING = { seconds: 0.3, delay: 0 }

const KBD =
  'rounded bg-indigo-950/60 px-1.5 py-0.5 font-sans text-xs font-semibold text-indigo-100 shadow-[inset_0_-1px_0_rgba(255,255,255,0.15)]'

/** The selected narrative scene as the players would see it, timings resolved. */
function NarrativePreview({ scene }: { scene: NarrativeSceneData }) {
  const { t } = useTranslation()
  const defaults = useShowDefaults() ?? DEFAULT_SHOW_DEFAULTS
  const snapshot = useMemo(() => resolveLiveScene(scene, defaults), [scene, defaults])
  const onAir = useShowStore((s) => s.show.mode === 'scene' && s.show.live?.sceneId === scene.id)

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none rounded-lg ring-2 ring-indigo-500/70">
        <ScaledStage>
          <NarrativeScene scene={snapshot} />
          <AmbienceLayer key={scene.id} effects={scene.effects} timing={PREVIEW_TIMING} />
          {snapshot.heading && snapshot.heading.stay !== 'manual' && (
            <HeadingText heading={snapshot.heading} />
          )}
          {/* The texts that appear with the scene, as the players will first see them. */}
          {snapshot.texts
            .filter((text) => text.autoShow)
            .map((text) => (
              <OverlayText
                key={text.id}
                text={text.text}
                textStyle={text.style}
                position={text.position}
                anchor={text.anchor}
              />
            ))}
        </ScaledStage>
      </div>
      <SceneFacts scene={scene}>
        {snapshot.fadeSeconds === 0
          ? t('stage.preview.cut')
          : t('stage.preview.transition', { seconds: snapshot.fadeSeconds })}
      </SceneFacts>
      <Button
        variant="primary"
        className="h-12 w-full text-base"
        disabled={onAir}
        onClick={() => void goLive(scene.id)}
      >
        <Radio className="h-5 w-5" aria-hidden="true" />
        {onAir ? t('stage.preview.alreadyOnAir') : t('stage.preview.goLive')}
        {!onAir && (
          <kbd className={`ml-1 ${KBD}`} aria-hidden="true">
            {t('stage.keys.enter')}
          </kbd>
        )}
      </Button>
    </>
  )
}

/** An encounter: its field as it will look once it starts, and the way to prepare it. */
function BattlePreview({ scene }: { scene: Encounter }) {
  const { t } = useTranslation()
  const party = useUnits('party')
  const bestiary = useUnits('enemy')
  const units = useMemo(
    () => new Map<UnitId, Unit>([...(party ?? []), ...(bestiary ?? [])].map((u) => [u.id, u])),
    [party, bestiary],
  )
  const battle = useMemo(() => previewBattle(scene, units), [scene, units])
  const { dispatch } = useBattleActions()
  // The field holds this scene, waiting for the start: the next step is starting it.
  const prepared = useBattleStore(
    (s) =>
      s.battle.phase === 'preparation' &&
      s.battle.name === scene.name &&
      s.battle.combatants.some((c) => c.side === 'enemy'),
  )
  const enemies = scene.enemies.reduce((sum, e) => sum + e.count, 0)

  // Enter or double click on the card presses this preview's primary command, once.
  const primary = useRef<HTMLDivElement>(null)
  const pressed = useRegia((s) => s.pressed === scene.id)
  const clearPress = useRegia((s) => s.clearPress)
  useEffect(() => {
    if (!pressed) return
    clearPress()
    primary.current?.querySelector('button')?.click()
  }, [pressed, clearPress])

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none rounded-lg ring-2 ring-indigo-500/70">
        <ScaledStage>
          <SceneEditingContext.Provider value={true}>
            <BattleStage battle={battle} />
          </SceneEditingContext.Provider>
          <AmbienceLayer key={scene.id} effects={scene.effects} timing={PREVIEW_TIMING} />
        </ScaledStage>
      </div>
      <SceneFacts scene={scene}>
        {t('scenes.summary', { party: scene.partyUnitIds.length, enemies })}
      </SceneFacts>
      <div ref={primary} className="contents">
        {prepared ? (
          <Button
            variant="primary"
            className="h-12 w-full text-base"
            onClick={() => dispatch({ type: 'START_BATTLE' })}
          >
            <Swords className="h-5 w-5" aria-hidden="true" />
            {t('master.battle.start')}
          </Button>
        ) : (
          <div className="flex flex-col gap-1.5 [&_button]:h-12 [&_button]:w-full [&_button]:text-base [&>*]:w-full">
            <LoadSceneButton scene={scene} label={t('stage.preview.prepare')} />
          </div>
        )}
      </div>
      <p className="text-xs text-slate-400">
        {prepared ? t('stage.preview.preparedHint') : t('stage.preview.prepareHint')}
      </p>
    </>
  )
}

/** Name, one fact (timing or line-up) and the way to the editor. */
function SceneFacts({ scene, children }: { scene: Scene; children: string }) {
  const { t } = useTranslation()
  const { music, defaultMusicId, ambient } = scene.audio
  const track = useAssetMeta(music.find((m) => m.id === defaultMusicId)?.assetId ?? null)?.name
  const videoSound = scene.kind === 'narrative' && (scene.media?.videoAudio ?? false)
  const sound = [
    track,
    ambient.length > 0 ? t('stage.onAir.ambient', { count: ambient.length }) : null,
    videoSound ? t('stage.onAir.videoSound') : null,
  ].filter(Boolean)
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display min-w-0 truncate text-lg font-semibold tracking-wide text-slate-50">
          {scene.name}
        </h3>
        <Link
          to={scenePath(scene.id)}
          className="-mt-0.5 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {t('stage.preview.edit')}
        </Link>
      </div>
      <p className="flex min-w-0 items-center gap-1.5 text-sm text-slate-400">
        <span className="shrink-0 tabular-nums">{children}</span>
        <span aria-hidden="true">·</span>
        <Music className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only">{t('stage.onAir.music')}:</span>
        <span className={`truncate ${sound.length > 0 ? 'text-slate-200' : ''}`}>
          {sound.length > 0 ? sound.join(' · ') : t('stage.onAir.noMusic')}
        </span>
      </p>
    </div>
  )
}

/**
 * The selected scene before it goes on air. "Manda in onda" is the page's one primary command;
 * for a battle it prepares the field, then starts it.
 */
export function PreviewPanel({ scene }: { scene: Scene | null }) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="regia-preview" className="flex flex-col gap-3">
      <h2
        id="regia-preview"
        className="text-xs font-semibold tracking-wider text-slate-400 uppercase"
      >
        {t('stage.preview.title')}
      </h2>
      {scene === null ? (
        <>
          <div className="flex aspect-video items-center justify-center rounded-lg bg-slate-900/60 px-8 text-center text-sm text-slate-400 ring-1 ring-slate-800">
            {t('stage.preview.empty')}
          </div>
          {/* The primary command keeps its place, waiting for a scene. */}
          <Button variant="primary" className="h-12 w-full text-base" disabled>
            <Radio className="h-5 w-5" aria-hidden="true" />
            {t('stage.preview.goLive')}
          </Button>
        </>
      ) : scene.kind === 'narrative' ? (
        <NarrativePreview scene={scene} />
      ) : (
        <BattlePreview scene={scene} />
      )}
    </section>
  )
}
