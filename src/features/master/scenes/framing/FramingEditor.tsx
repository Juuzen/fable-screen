import { Crop, FlipHorizontal2, FlipVertical2, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssetLoad } from '@/app/assets/assetResolver'
import {
  clampFraming,
  DEFAULT_FRAMING,
  isDefaultFraming,
  MAX_FRAMING_SCALE,
  MIN_FRAMING_SCALE,
  zoomAt,
  type Framing,
  type SceneMedia,
} from '@/domain'
import { BackgroundMedia } from '@/features/display'
import { Button } from '@/shared/ui/Button'
import { Slider } from '@/shared/ui/fields'

import { FitStage } from '../layout/FitStage'

type Props = {
  sceneName: string
  media: SceneMedia
  onChange: (framing: Framing) => void
}

/** The zoom slider works in powers of two, so every step feels the same. */
const toSlider = (scale: number) => Math.log2(scale)
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** How the picture sits in the players' screen, set on a full-window preview of that screen. */
export function FramingEditor({ sceneName, media, onChange }: Props) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" onClick={() => setOpen(true)}>
        <Crop className="h-4 w-4" aria-hidden="true" />
        {t('framing.open')}
      </Button>
      {!isDefaultFraming(media.framing) && (
        <span className="text-sm text-slate-400">{t('framing.custom')}</span>
      )}
      {open && (
        <FramingDialog
          sceneName={sceneName}
          media={media}
          onChange={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}

function FramingDialog({ sceneName, media, onChange, onClose }: Props & { onClose: () => void }) {
  const { t } = useTranslation()
  const dialog = useRef<HTMLDialogElement>(null)
  const asset = useAssetLoad(media.assetId)
  const { framing } = media
  const set = (changes: Partial<Framing>) => onChange(clampFraming({ ...framing, ...changes }))
  const flipClass = (on: boolean) => (on ? 'bg-indigo-500/20! ring-indigo-400!' : '')

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-label={t('framing.title')}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-screen max-w-none flex-col bg-slate-950 text-slate-100 open:flex"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-800 px-5 py-3">
        <div className="flex min-w-0 items-baseline gap-3">
          <h2 className="font-display text-xl font-bold tracking-wide">{t('framing.title')}</h2>
          <span className="font-display truncate text-slate-400">{sceneName}</span>
        </div>
        <Button className="ml-auto" autoFocus onClick={() => dialog.current?.close()}>
          <X className="h-4 w-4" aria-hidden="true" />
          {t('framing.close')}
        </Button>
      </header>
      <div className="min-h-0 flex-1 p-5">
        <FitStage
          stage={
            asset && (asset.kind === 'image' || asset.kind === 'video') ? (
              <BackgroundMedia asset={asset} framing={framing} />
            ) : null
          }
          renderOverlay={(scale) => (
            <FramingPad framing={framing} stageScale={scale} onChange={onChange} />
          )}
        />
      </div>
      <footer className="flex shrink-0 flex-wrap items-end gap-x-8 gap-y-3 border-t border-slate-800 px-5 py-4">
        <Slider
          label={t('framing.scale')}
          className="w-60"
          min={toSlider(MIN_FRAMING_SCALE)}
          max={toSlider(MAX_FRAMING_SCALE)}
          step={0.01}
          value={toSlider(framing.scale)}
          format={() => `${Math.round(framing.scale * 100)}%`}
          onChange={(power) => set({ scale: 2 ** power })}
        />
        <Slider
          label={t('framing.rotation')}
          className="w-60"
          min={-180}
          max={180}
          value={framing.rotation}
          format={(degrees) => `${degrees}°`}
          onChange={(rotation) => set({ rotation })}
        />
        <Button
          aria-pressed={framing.flipX}
          className={flipClass(framing.flipX)}
          onClick={() => set({ flipX: !framing.flipX })}
        >
          <FlipHorizontal2 className="h-4 w-4" aria-hidden="true" />
          {t('framing.flipX')}
        </Button>
        <Button
          aria-pressed={framing.flipY}
          className={flipClass(framing.flipY)}
          onClick={() => set({ flipY: !framing.flipY })}
        >
          <FlipVertical2 className="h-4 w-4" aria-hidden="true" />
          {t('framing.flipY')}
        </Button>
        <Button
          variant="ghost"
          disabled={isDefaultFraming(framing)}
          onClick={() => onChange(DEFAULT_FRAMING)}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t('framing.reset')}
        </Button>
        <p className="basis-full text-sm text-slate-400">{t('framing.hint')}</p>
      </footer>
    </dialog>
  )
}

type PadProps = { framing: Framing; stageScale: number; onChange: (framing: Framing) => void }

/** The surface over the preview: drag moves the picture, the wheel sizes it, arrows nudge it. */
function FramingPad({ framing, stageScale, onChange }: PadProps) {
  const { t } = useTranslation()
  const pad = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; from: Framing } | null>(null)

  // React listens to the wheel passively: the page would zoom with Ctrl held.
  useEffect(() => {
    const el = pad.current
    if (!el || stageScale === 0) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const point = {
        x: (e.clientX - box.left - box.width / 2) / stageScale,
        y: (e.clientY - box.top - box.height / 2) / stageScale,
      }
      onChange(zoomAt(framing, 2 ** (-e.deltaY / 500), point))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [framing, stageScale, onChange])

  const move = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d || stageScale === 0) return
    onChange(
      clampFraming({
        ...d.from,
        x: d.from.x + (e.clientX - d.x) / stageScale,
        y: d.from.y + (e.clientY - d.y) / stageScale,
      }),
    )
  }
  const end = () => {
    drag.current = null
  }

  return (
    <div
      ref={pad}
      role="application"
      tabIndex={0}
      aria-label={t('framing.stage')}
      className="absolute inset-0 cursor-move touch-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-400"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, from: framing }
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(e) => {
        const step = ARROWS[e.key]
        if (!step) return
        e.preventDefault()
        const by = e.shiftKey ? 50 : 5
        onChange(
          clampFraming({ ...framing, x: framing.x + step[0] * by, y: framing.y + step[1] * by }),
        )
      }}
    />
  )
}
