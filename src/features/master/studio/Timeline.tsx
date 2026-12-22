import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import type { Clip, EffectPlan, StudioEffect } from '@/effects'
import { Slider } from '@/shared/ui/fields'

import { useClipName } from './effectNames'
import type { StudioClock } from './studioClock'
import {
  clampLength,
  clampTime,
  lengthOf,
  patchClip,
  removeClip,
  rowsOf,
  seconds,
  TIME_STEP_MS,
} from './studioModel'

const LABELS = 'w-44 shrink-0'
const LABELS_PX = 176
/** Never less than this on the whole width, however short the effect. */
const SHORTEST_SPAN_MS = 2000
const STEPS_MS = [50, 100, 250, 500, 1000, 2000, 5000]
const MIN_STEP_PX = 56
const SOUND_PX = 14

const LOOKS: Record<Clip['kind'], string> = {
  motion: 'bg-sky-800 ring-sky-500',
  visual: 'bg-indigo-700 ring-indigo-400',
  sound: 'bg-emerald-700 ring-emerald-400',
}

type Props = {
  effect: StudioEffect
  plan: EffectPlan
  clock: StudioClock
  selectedId: string | null
  onSelect: (id: string | null) => void
  onChange: (effect: StudioEffect) => void
}

/** Follows a drag along the timeline, in ms from where it began. */
function useTimeDrag(msPerPx: number) {
  const drag = useRef<{ x: number; act: (deltaMs: number) => void } | null>(null)
  return {
    begin: (e: ReactPointerEvent<HTMLElement>, act: (deltaMs: number) => void) => {
      if (e.button !== 0) return
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { x: e.clientX, act }
    },
    handlers: {
      onPointerMove: (e: ReactPointerEvent) =>
        drag.current?.act((e.clientX - drag.current.x) * msPerPx),
      onPointerUp: () => {
        drag.current = null
      },
      onPointerCancel: () => {
        drag.current = null
      },
    },
  }
}

const nudge = (e: { key: string; shiftKey: boolean }): number => {
  const by = e.shiftKey ? 10 * TIME_STEP_MS : TIME_STEP_MS
  return e.key === 'ArrowRight' ? by : e.key === 'ArrowLeft' ? -by : 0
}

/** The clips in time, one above the other; the moment shown and the impact go across them all. */
export function Timeline({ effect, plan, clock, selectedId, onSelect, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const nameOf = useClipName()
  const area = useRef<HTMLDivElement>(null)
  const playhead = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(800)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const el = area.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setWidth(Math.max(el.clientWidth - LABELS_PX, 200)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const span = Math.max(plan.totalMs * 1.08, SHORTEST_SPAN_MS)
  const lane = width * zoom
  const pxPerMs = lane / span
  const drag = useTimeDrag(1 / pxPerMs)
  const stepMs = STEPS_MS.find((ms) => ms * pxPerMs >= MIN_STEP_PX) ?? 5000
  const marks = Array.from({ length: Math.floor(span / stepMs) + 1 }, (_, i) => i * stepMs)
  const read = (ms: number) => seconds(ms, i18n.language)

  useEffect(() => {
    let request = 0
    const tick = () => {
      request = requestAnimationFrame(tick)
      const ms = Math.min(clock.now(), span)
      const el = playhead.current
      if (!el) return
      el.style.transform = `translateX(${ms * pxPerMs}px)`
      el.setAttribute('aria-valuenow', String(Math.round(ms)))
    }
    tick()
    return () => cancelAnimationFrame(request)
  }, [clock, pxPerMs, span])

  const seekTo = (ms: number) => {
    clock.pause()
    clock.seek(Math.min(clampTime(ms), span))
  }
  const setImpact = (ms: number) => onChange({ ...effect, impactMs: clampTime(ms) })
  const moveClip = (clip: Clip, startMs: number) =>
    onChange(patchClip(effect, clip.id, { startMs: clampTime(startMs) }))

  return (
    <section
      aria-label={t('studio.timeline.title')}
      className="flex min-w-0 flex-col rounded-xl border border-slate-800 bg-slate-900/60"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2">
        <p className="text-sm text-slate-400">{t('studio.timeline.hint')}</p>
        <Slider
          label={t('studio.timeline.zoom')}
          min={1}
          max={8}
          step={0.5}
          value={zoom}
          onChange={setZoom}
          format={(v) => `${v}×`}
          className="w-36"
        />
      </header>
      <div ref={area} className="overflow-x-auto border-t border-slate-800">
        <div className="relative" style={{ width: LABELS_PX + lane }}>
          <div className="flex h-9">
            <span className={`${LABELS} sticky left-0 z-30 bg-slate-900`} />
            {/* Pressing anywhere on the ruler shows that moment. */}
            <div
              className="relative flex-1 cursor-pointer touch-none border-b border-slate-800"
              onPointerDown={(e) => {
                const from = (e.clientX - e.currentTarget.getBoundingClientRect().left) / pxPerMs
                seekTo(from)
                drag.begin(e, (delta) => seekTo(from + delta))
              }}
              {...drag.handlers}
            >
              {marks.map((ms) => (
                <span
                  key={ms}
                  className="absolute bottom-0 border-l border-slate-600 pl-1 text-[11px] leading-4 text-slate-400 tabular-nums"
                  style={{ left: ms * pxPerMs }}
                >
                  {read(ms)}
                </span>
              ))}
            </div>
          </div>
          <ul>
            {rowsOf(effect.clips).map((clips) => {
              const [first] = clips
              const label =
                first!.kind === 'motion' ? t('studio.timeline.movement') : nameOf(first!)
              return (
                <li key={first!.kind === 'motion' ? 'motion' : first!.id} className="flex h-9">
                  <span
                    className={`${LABELS} sticky left-0 z-30 truncate border-r border-slate-800 bg-slate-900 px-4 text-sm leading-9 text-slate-300`}
                    title={label}
                  >
                    {label}
                  </span>
                  <div
                    className="relative flex-1 border-b border-slate-800/70"
                    onPointerDown={() => onSelect(null)}
                  >
                    {clips.map((clip) => {
                      const name = nameOf(clip)
                      const length = lengthOf(clip)
                      return (
                        <div
                          key={clip.id}
                          className="absolute inset-y-1"
                          style={{
                            left: clip.startMs * pxPerMs,
                            width: clip.kind === 'sound' ? SOUND_PX : length * pxPerMs,
                          }}
                        >
                          <button
                            type="button"
                            aria-pressed={selectedId === clip.id}
                            aria-label={t('studio.timeline.clip', {
                              name,
                              start: read(clip.startMs),
                              end: read(clip.startMs + length),
                            })}
                            title={name}
                            className={`h-full w-full cursor-grab touch-none overflow-hidden rounded px-1.5 text-left text-xs whitespace-nowrap text-white ring-1 ring-inset focus-visible:outline-2 focus-visible:outline-white ${LOOKS[clip.kind]} ${
                              selectedId === clip.id ? 'ring-2 ring-white! brightness-125' : ''
                            }`}
                            onClick={() => onSelect(clip.id)}
                            onPointerDown={(e) => {
                              onSelect(clip.id)
                              drag.begin(e, (delta) => moveClip(clip, clip.startMs + delta))
                            }}
                            {...drag.handlers}
                            onKeyDown={(e) => {
                              const by = nudge(e)
                              if (by !== 0) {
                                e.preventDefault()
                                moveClip(clip, clip.startMs + by)
                              } else if (e.key === 'Delete' || e.key === 'Backspace') {
                                onSelect(null)
                                onChange(removeClip(effect, clip.id))
                              }
                            }}
                          >
                            {clip.kind !== 'sound' && name}
                          </button>
                          {clip.kind !== 'sound' && (
                            <span
                              title={t('studio.timeline.resize', { name })}
                              className="absolute inset-y-0 right-0 w-2 cursor-ew-resize touch-none rounded-r bg-white/25 hover:bg-white/70"
                              onPointerDown={(e) => {
                                onSelect(clip.id)
                                drag.begin(e, (delta) =>
                                  onChange(
                                    patchClip(effect, clip.id, {
                                      durationMs: clampLength(clip.startMs, length + delta),
                                    }),
                                  ),
                                )
                              }}
                              {...drag.handlers}
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </li>
              )
            })}
          </ul>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-20 overflow-hidden"
            style={{ left: LABELS_PX }}
          >
            <div
              role="slider"
              tabIndex={0}
              aria-label={t('studio.timeline.impact')}
              aria-valuemin={0}
              aria-valuemax={Math.round(span)}
              aria-valuenow={effect.impactMs}
              aria-valuetext={t('studio.seconds', { s: read(effect.impactMs) })}
              title={t('studio.timeline.impactHint')}
              className="group pointer-events-auto absolute inset-y-0 w-3 -translate-x-1/2 cursor-ew-resize touch-none focus-visible:outline-none"
              style={{ left: effect.impactMs * pxPerMs }}
              onPointerDown={(e) => drag.begin(e, (delta) => setImpact(effect.impactMs + delta))}
              {...drag.handlers}
              onKeyDown={(e) => {
                const by = nudge(e)
                if (by === 0) return
                e.preventDefault()
                setImpact(effect.impactMs + by)
              }}
            >
              <span className="absolute top-0 left-1/2 -translate-x-1/2 rounded bg-amber-300 px-1.5 text-[11px] leading-4 font-semibold text-slate-950 group-focus-visible:ring-2 group-focus-visible:ring-white">
                {t('studio.timeline.impact')}
              </span>
              <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-amber-300" />
            </div>
            <div
              ref={playhead}
              role="slider"
              tabIndex={0}
              aria-label={t('studio.timeline.playhead')}
              aria-valuemin={0}
              aria-valuemax={Math.round(span)}
              aria-valuenow={0}
              className="absolute inset-y-0 left-0 w-0.5 bg-white focus-visible:outline-2 focus-visible:outline-indigo-400"
              onKeyDown={(e) => {
                const by = nudge(e)
                if (by === 0) return
                e.preventDefault()
                seekTo(clock.now() + by)
              }}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
