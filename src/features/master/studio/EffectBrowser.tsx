import { Check, Repeat, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssets } from '@/app/library/assetHooks'
import {
  DRAWINGS,
  FIELD_CLIPS,
  parseSource,
  PIXEL_CATEGORIES,
  PIXEL_EFFECTS,
  pixelEffect,
  type ClipSource,
} from '@/effects'
import { planOnStage, bodyIn } from '@/features/display'
import { Button } from '@/shared/ui/Button'

import { AddAsset } from '../assets/AddAsset'
import { useSourceName, type PixelCategory } from './effectNames'
import { castSlots } from './previewCast'
import { createStudioClock } from './studioClock'
import { clipFor, newEffect } from './studioModel'
import { StudioStage } from './StudioStage'

const FAMILIES = ['drawings', 'field', 'videos'] as const
type Family = (typeof FAMILIES)[number]

const FIRST = [0] as const

type Props = {
  /** The clip being replaced, or null for a new one. */
  current: ClipSource | null
  onPick: (source: ClipSource, videoMs: number | null) => void
  onClose: () => void
}

/** Every picture that can go on a timeline, by family or by name, each seen in motion. */
export function EffectBrowser({ current, onPick, onClose }: Props) {
  const { t } = useTranslation()
  const nameOf = useSourceName()
  const dialog = useRef<HTMLDialogElement>(null)
  const videos = useAssets('effect')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<ClipSource>(current ?? `px:${PIXEL_EFFECTS[0]!.id}`)
  const [family, setFamily] = useState(() => familyOf(picked))

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  const all: ClipSource[] = [
    ...PIXEL_EFFECTS.map((e): ClipSource => `px:${e.id}`),
    ...DRAWINGS.map((d): ClipSource => `svg:${d}`),
    ...FIELD_CLIPS.map((f): ClipSource => `field:${f}`),
    ...(videos ?? []).map((v): ClipSource => `video:${v.id}`),
  ]
  const wanted = query.trim().toLowerCase()
  const shown = all.filter((source) =>
    wanted ? nameOf(source).toLowerCase().includes(wanted) : familyOf(source) === family,
  )
  const videoMs = (source: ClipSource) =>
    videos?.find((v) => `video:${v.id}` === source)?.durationMs ?? null
  const use = (source: ClipSource) => {
    onPick(source, videoMs(source))
    dialog.current?.close()
  }

  return (
    <dialog
      ref={dialog}
      aria-label={t('studio.browser.title')}
      onClose={onClose}
      className="m-auto h-[min(46rem,92dvh)] w-[min(76rem,95vw)] flex-col rounded-xl border border-slate-700 bg-slate-950 text-slate-100 backdrop:bg-black/60 open:flex"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-4 border-b border-slate-800 px-5 py-3">
        <h2 className="font-display text-xl font-bold tracking-wide">
          {t('studio.browser.title')}
        </h2>
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-md bg-slate-900 px-3 ring-1 ring-slate-700 focus-within:ring-indigo-400">
          <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            aria-label={t('studio.browser.search')}
            placeholder={t('studio.browser.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full bg-transparent text-sm focus:outline-none"
          />
        </label>
        <Button variant="ghost" onClick={() => dialog.current?.close()}>
          <X className="h-4 w-4" aria-hidden="true" />
          {t('studio.browser.close')}
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label={t('studio.browser.categories')}
          className="flex w-40 shrink-0 flex-col overflow-y-auto border-r border-slate-800 p-2"
        >
          {[...PIXEL_CATEGORIES, ...FAMILIES].map((id) => {
            const on = !wanted && family === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setFamily(id)
                  setQuery('')
                }}
                className={`shrink-0 rounded-md px-3 py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                  on ? 'bg-indigo-500/25 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {isFamily(id)
                  ? t(`studio.browser.${id}`)
                  : t(`pixelEffects.categories.${id as PixelCategory}`)}
              </button>
            )
          })}
        </nav>
        <div className="min-w-0 flex-1 overflow-y-auto p-4">
          {shown.length === 0 && (
            <p className="text-sm text-slate-400">
              {t(wanted ? 'studio.browser.noMatch' : 'studio.browser.noVideos')}
            </p>
          )}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
            {shown.map((source) => (
              <li key={source}>
                <button
                  type="button"
                  aria-pressed={source === picked}
                  onClick={() => setPicked(source)}
                  onDoubleClick={() => use(source)}
                  className={`flex h-10 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm ring-1 focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                    source === picked
                      ? 'bg-indigo-500/25 text-white ring-indigo-400'
                      : 'bg-slate-900 text-slate-200 ring-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{nameOf(source)}</span>
                  {isLoop(source) && (
                    <Repeat
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-label={t('studio.browser.loop')}
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
          {family === 'videos' && !wanted && (
            <div className="mt-4">
              <AddAsset
                role="effect"
                label={t('studio.browser.addVideo')}
                onAdd={(id) => setPicked(`video:${id}`)}
              />
            </div>
          )}
        </div>
        <aside className="flex w-[26rem] shrink-0 flex-col gap-3 border-l border-slate-800 p-4">
          <div
            className="aspect-video"
            role="img"
            aria-label={t('studio.browser.preview', { name: nameOf(picked) })}
          >
            <Sample key={picked} source={picked} videoMs={videoMs(picked)} />
          </div>
          <p className="font-display truncate text-lg font-semibold">{nameOf(picked)}</p>
          <Button variant="primary" onClick={() => use(picked)}>
            <Check className="h-4 w-4" aria-hidden="true" />
            {t('studio.browser.use')}
          </Button>
        </aside>
      </div>
    </dialog>
  )
}

/** One picture alone, over and over. */
function Sample({ source, videoMs }: { source: ClipSource; videoMs: number | null }) {
  const [clock] = useState(() => {
    const running = createStudioClock()
    running.play()
    return running
  })
  const { plan, slots } = useMemo(() => {
    const cast = castSlots({ acting: 'party', targets: 1, moved: {} })
    const effect = { ...newEffect('sample', '-'), clips: [clipFor(source, 0, videoMs)] }
    return {
      slots: cast,
      plan: planOnStage(effect, bodyIn(cast.actor), cast.targets.map(bodyIn), false),
    }
  }, [source, videoMs])
  // No impact here: only the picture.
  const quiet = useMemo(() => ({ ...plan, impacts: [] }), [plan])
  return (
    <div inert className="h-full">
      <StudioStage plan={quiet} clock={clock} loop slots={slots} order={FIRST} />
    </div>
  )
}

const isFamily = (id: string): id is Family => (FAMILIES as readonly string[]).includes(id)

function familyOf(source: ClipSource): string {
  const { kind, name } = parseSource(source)
  if (kind === 'px') return name.slice(0, name.indexOf('/'))
  return kind === 'svg' ? 'drawings' : kind === 'field' ? 'field' : 'videos'
}

function isLoop(source: ClipSource): boolean {
  const { kind, name } = parseSource(source)
  return kind === 'px' && (pixelEffect(name)?.loop ?? false)
}
