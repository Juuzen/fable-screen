import { ArrowLeft, Pause, Play, Repeat, SkipBack, Sparkles } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { library } from '@/app/library/library'
import {
  addClip,
  clampTime,
  clipFor,
  DEFAULT_MOTION,
  EFFECT_TYPES,
  MAX_CLIPS,
  MOVES,
  StudioEffectSchema,
  type Clip,
  type EffectType,
  type StudioEffect,
} from '@/effects'
import { bodyIn, planOnStage } from '@/features/display'
import { Button } from '@/shared/ui/Button'
import { Slider, TextField, Toggle } from '@/shared/ui/fields'
import { Popover } from '@/shared/ui/Popover'

import { SELECT } from '../action/pickers'
import { AddAsset } from '../assets/AddAsset'
import { AssetPicker } from '../assets/AssetPicker'
import { SaveIndicator } from '../library/SaveIndicator'
import { useAutosave } from '../library/useAutosave'
import { sectionPath } from '../shell/sections'
import { ClipInspector } from './ClipInspector'
import { EffectBrowser } from './EffectBrowser'
import { castSlots, MAX_PREVIEW_TARGETS, usePreviewCast } from './previewCast'
import { createStudioClock, type StudioClock } from './studioClock'
import { patchClip, removeClip, seconds } from './studioModel'
import { StudioStage } from './StudioStage'
import { Timeline } from './Timeline'

const MAX_PREVIEW_HITS = 10
const MOVE_MS = {
  advance: DEFAULT_MOTION.advanceMs,
  cast: DEFAULT_MOTION.castMs,
  retreat: DEFAULT_MOTION.retreatMs,
}

/** The Effect Studio: one effect, seen as it will play, with its clips in time. */
export function EffectEditor({ saved }: { saved: StudioEffect }) {
  const { t, i18n } = useTranslation()
  const typeId = useId()
  const [effect, setEffect] = useState(saved)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [browsing, setBrowsing] = useState<'new' | 'replace' | null>(null)
  const [loop, setLoop] = useState(true)
  const [clock] = useState(() => createStudioClock())
  const parsed = StudioEffectSchema.safeParse({ ...effect, updatedAt: 0 })
  const status = useAutosave(parsed.success ? parsed.data : null, library.saveEffect)

  const cast = usePreviewCast()
  const { acting, targets, hits, moved } = cast
  const slots = useMemo(() => castSlots({ acting, targets, moved }), [acting, targets, moved])
  // Blow after blow, the preview goes round its targets.
  const order = useMemo(
    () => Array.from({ length: effect.multiple ? hits : targets }, (_, i) => i % targets),
    [effect.multiple, hits, targets],
  )
  const plan = useMemo(
    () =>
      planOnStage(
        effect,
        bodyIn(slots.actor),
        order.map((i) => bodyIn(slots.targets[i]!)),
        effect.multiple,
      ),
    [effect, slots, order],
  )

  const selected = effect.clips.find((c) => c.id === selectedId) ?? null
  const full = effect.clips.length >= MAX_CLIPS
  const add = (clip: Clip) => {
    setEffect((e) => addClip(e, clip))
    setSelectedId(clip.id)
  }
  const set = (changes: Partial<StudioEffect>) => setEffect((e) => ({ ...e, ...changes }))
  /** New clips go where the GM is looking; from the very start, where the action begins. */
  const here = () => {
    const ms = clampTime(clock.now())
    return ms === 0 || clock.isPlaying() ? DEFAULT_MOTION.advanceMs + DEFAULT_MOTION.castMs : ms
  }

  return (
    <section aria-label={effect.name} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <Link
          to={sectionPath('effects')}
          className="inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('studio.back')}
        </Link>
        <TextField
          label={t('studio.name')}
          value={effect.name}
          maxLength={40}
          onChange={(e) => set({ name: e.target.value })}
          aria-invalid={effect.name.trim() === '' || undefined}
          className="w-64"
        />
        <div className="flex w-44 flex-col gap-1">
          <label
            htmlFor={typeId}
            className="text-xs font-medium tracking-wide text-slate-400 uppercase"
          >
            {t('studio.type')}
          </label>
          <select
            id={typeId}
            className={SELECT}
            value={effect.type ?? ''}
            onChange={(e) => set({ type: (e.target.value || null) as EffectType | null })}
          >
            <option value="">{t('studio.noType')}</option>
            {EFFECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`elements.${type}`)}
              </option>
            ))}
          </select>
        </div>
        <Slider
          label={t('studio.stagger')}
          min={0}
          max={2000}
          step={50}
          value={effect.staggerMs}
          onChange={(staggerMs) => set({ staggerMs })}
          format={(ms) =>
            ms === 0 && !effect.multiple
              ? t('studio.together')
              : t('studio.seconds', { s: seconds(ms, i18n.language) })
          }
          className="w-56"
        />
        <div className="pb-1">
          <Toggle
            label={t('studio.multiple')}
            description={t('studio.multipleHint')}
            checked={effect.multiple}
            // Blows need some time between them.
            onChange={(multiple) =>
              set({ multiple, staggerMs: multiple ? effect.staggerMs || 400 : effect.staggerMs })
            }
          />
        </div>
        <div className="ml-auto pb-2">
          <SaveIndicator status={status} />
        </div>
      </header>

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label={t('studio.preview.title')} className="flex min-w-0 flex-col gap-3">
            <div className="aspect-video max-h-[44dvh] w-full">
              <StudioStage plan={plan} clock={clock} loop={loop} slots={slots} order={order} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Transport clock={clock} totalMs={plan.totalMs} />
              <Button
                variant="ghost"
                aria-pressed={loop}
                className={loop ? 'bg-indigo-500/20 text-white' : ''}
                onClick={() => setLoop(!loop)}
              >
                <Repeat className="h-4 w-4" aria-hidden="true" />
                {t('studio.loop')}
              </Button>
              <div className="ml-auto flex flex-wrap items-center gap-4">
                <Slider
                  label={t('studio.preview.targets')}
                  min={1}
                  max={MAX_PREVIEW_TARGETS}
                  value={targets}
                  onChange={(n) => cast.set({ targets: n })}
                  className="w-28"
                />
                {effect.multiple && (
                  <Slider
                    label={t('studio.preview.hits')}
                    min={2}
                    max={MAX_PREVIEW_HITS}
                    value={hits}
                    onChange={(n) => cast.set({ hits: n })}
                    className="w-28"
                  />
                )}
                <div role="group" aria-label={t('studio.preview.arrange')} className="flex gap-1">
                  {(['party', 'enemies'] as const).map((who) => (
                    <Button
                      key={who}
                      size="sm"
                      aria-pressed={acting === who}
                      className={acting === who ? 'bg-indigo-500/25! ring-indigo-400!' : ''}
                      onClick={() => cast.arrange(who)}
                    >
                      {t(`studio.preview.${who}`)}
                    </Button>
                  ))}
                </div>
                <Popover label={t('studio.preview.images')} trigger={t('studio.preview.images')}>
                  <div className="flex w-80 flex-col gap-4">
                    <AssetPicker
                      role="art"
                      size="sm"
                      label={t('studio.preview.actorImage')}
                      value={cast.actorImage}
                      onChange={(actorImage) => cast.set({ actorImage })}
                    />
                    <AssetPicker
                      role="art"
                      size="sm"
                      label={t('studio.preview.targetImage')}
                      value={cast.targetImage}
                      onChange={(targetImage) => cast.set({ targetImage })}
                    />
                  </div>
                </Popover>
              </div>
            </div>
            <p className="text-xs text-slate-400">{t('studio.preview.hint')}</p>
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={full} onClick={() => setBrowsing('new')}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {t('studio.add.visual')}
            </Button>
            <AddAsset
              role="sfx"
              label={t('studio.add.sound')}
              disabled={full}
              onAdd={(assetId) =>
                add({
                  id: crypto.randomUUID(),
                  kind: 'sound',
                  assetId,
                  spot: 'actor',
                  startMs: here(),
                  volume: 100,
                })
              }
            />
            {MOVES.filter(
              (move) => !effect.clips.some((c) => c.kind === 'motion' && c.move === move),
            ).map((move) => (
              <Button
                key={move}
                size="sm"
                disabled={full}
                onClick={() =>
                  add({
                    id: crypto.randomUUID(),
                    kind: 'motion',
                    move,
                    startMs: move === 'advance' ? 0 : here(),
                    durationMs: MOVE_MS[move],
                  })
                }
              >
                {t('studio.add.move')}: {t(`studio.moves.${move}`)}
              </Button>
            ))}
            {full && (
              <span className="text-sm text-amber-300">
                {t('studio.timeline.full', { count: MAX_CLIPS })}
              </span>
            )}
          </div>
          <Timeline
            effect={effect}
            plan={plan}
            clock={clock}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChange={setEffect}
          />
        </div>
        <aside className="self-start rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <ClipInspector
            clip={selected}
            onPatch={(patch) => selected && setEffect((e) => patchClip(e, selected.id, patch))}
            onReplace={() => setBrowsing('replace')}
            onDuplicate={() => selected && !full && add({ ...selected, id: crypto.randomUUID() })}
            onRemove={() => {
              if (selected) setEffect((e) => removeClip(e, selected.id))
              setSelectedId(null)
            }}
          />
        </aside>
      </div>

      {browsing && (
        <EffectBrowser
          current={browsing === 'replace' && selected?.kind === 'visual' ? selected.source : null}
          onClose={() => setBrowsing(null)}
          onPick={(source, videoMs) => {
            if (browsing === 'new' || selected?.kind !== 'visual') {
              add(clipFor(crypto.randomUUID(), source, here(), videoMs))
              return
            }
            // Its place in time and on the stage stays; what belongs to the old picture goes.
            const fresh = clipFor(selected.id, source, selected.startMs, videoMs)
            setEffect((e) =>
              patchClip(e, selected.id, {
                source,
                spot: fresh.spot,
                durationMs: fresh.durationMs,
                palette: null,
              }),
            )
          }}
        />
      )}
    </section>
  )
}

const TYPING = 'input, select, textarea, button, a, dialog, [role="slider"]'

/** Play, pause and back to the start; the space bar does it too. */
function Transport({ clock, totalMs }: { clock: StudioClock; totalMs: number }): ReactNode {
  const { t, i18n } = useTranslation()
  const playing = useSyncExternalStore(clock.subscribe, clock.isPlaying)
  const time = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let request = 0
    const tick = () => {
      request = requestAnimationFrame(tick)
      if (!time.current) return
      time.current.textContent = t('studio.time', {
        now: seconds(Math.min(clock.now(), totalMs), i18n.language),
        total: seconds(totalMs, i18n.language),
      })
    }
    tick()
    return () => cancelAnimationFrame(request)
  }, [clock, totalMs, t, i18n.language])

  const toggle = () => {
    if (clock.isPlaying()) return clock.pause()
    if (clock.now() >= totalMs) clock.seek(0)
    clock.play()
  }
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as HTMLElement).closest?.(TYPING)) return
      e.preventDefault()
      if (clock.isPlaying()) clock.pause()
      else clock.play()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [clock])

  return (
    <>
      <Button
        variant="ghost"
        aria-label={t('studio.restart')}
        title={t('studio.restart')}
        onClick={() => clock.seek(0)}
      >
        <SkipBack className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button variant="primary" className="w-32" onClick={toggle}>
        {playing ? (
          <Pause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4" aria-hidden="true" />
        )}
        {t(playing ? 'studio.pause' : 'studio.play')}
      </Button>
      <span ref={time} className="px-2 text-sm text-slate-300 tabular-nums" />
    </>
  )
}
