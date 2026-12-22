import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssetUrl } from '@/app/assets/assetResolver'
import { libraryAssetSource } from '@/app/assets/libraryAssets'
import { LibraryVideo } from '@/app/assets/LibraryVideo'
import { EffectPlayer, shakeAt, stanceAt, type EffectPlan } from '@/effects'
import {
  PlaceholderSprite,
  SPRITE_BOX,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  stepOf,
  type Slot,
} from '@/features/display'

import { FitStage } from '../scenes/layout/FitStage'
import { usePreviewCast, type CastKey } from './previewCast'
import type { StudioClock } from './studioClock'

/** A pause before starting over, to see the end. */
const LOOP_REST_MS = 400
const FLASH_MS = 260
/** A sound this late (a busy tab, a jump of the playhead) is better left out. */
const LATE_MS = 200

type Props = {
  plan: EffectPlan
  clock: StudioClock
  loop: boolean
  slots: { actor: Slot; targets: Slot[] }
  /** Which target each impact of the plan is for. */
  order: readonly number[]
}

/** The players' screen with who acts and the targets, playing the effect as the battle will. */
export function StudioStage({ plan, clock, loop, slots, order }: Props) {
  const { t } = useTranslation()
  const acting = usePreviewCast((s) => s.acting)
  const actorImage = usePreviewCast((s) => s.actorImage)
  const targetImage = usePreviewCast((s) => s.targetImage)
  const field = useRef<HTMLDivElement>(null)
  const actor = useRef<HTMLDivElement>(null)
  const step = stepOf(slots.actor.x)

  useEffect(() => {
    for (const { assetId } of plan.sounds) libraryAssetSource.load(assetId)
  }, [plan])

  useEffect(() => {
    let request = 0
    let before = clock.now()
    const targets = field.current?.querySelectorAll<HTMLElement>('[data-target]') ?? []
    const tick = () => {
      request = requestAnimationFrame(tick)
      const ms = clock.now()
      if (clock.isPlaying()) {
        for (const { atMs, assetId, volume } of plan.sounds) {
          if (atMs >= before && atMs < ms && ms - atMs < LATE_MS) playSound(assetId, volume)
        }
        if (ms > plan.totalMs + (loop ? LOOP_REST_MS : 0)) {
          if (loop) clock.seek(0)
          else {
            clock.pause()
            clock.seek(plan.totalMs)
          }
        }
      }
      before = ms
      const { x, y } = shakeAt(plan, ms)
      if (field.current) field.current.style.translate = `${x}px ${y}px`
      const { forward, casting } = stanceAt(plan, ms)
      if (actor.current) {
        actor.current.style.translate = `${forward * step}px 0`
        actor.current.style.filter = casting ? 'drop-shadow(0 0 22px rgba(255,235,160,.95))' : ''
      }
      targets.forEach((el, i) => {
        const hit = plan.impacts.some((at, n) => order[n] === i && ms >= at && ms < at + FLASH_MS)
        el.style.filter = hit ? 'brightness(2.4)' : ''
      })
    }
    tick()
    return () => cancelAnimationFrame(request)
  }, [plan, clock, loop, step, order])

  return (
    <FitStage
      stage={
        <div
          ref={field}
          className="absolute inset-0 bg-[linear-gradient(#26314f_0%,#3d4a6b_52%,#3a3f38_52%,#20241f_100%)]"
        >
          {slots.targets.map((slot, i) => (
            <Sprite
              key={i}
              target
              slot={slot}
              image={targetImage}
              name={String(i + 1)}
              side={acting === 'party' ? 'enemy' : 'ally'}
            />
          ))}
          <div ref={actor} className="absolute inset-0" style={{ zIndex: slots.actor.zIndex }}>
            <Sprite
              slot={slots.actor}
              image={actorImage}
              name="★"
              side={acting === 'party' ? 'ally' : 'enemy'}
            />
          </div>
          <div className="absolute inset-0" style={{ zIndex: 1250 }}>
            <EffectPlayer plan={plan} clock={clock} Video={LibraryVideo} />
          </div>
        </div>
      }
      renderOverlay={(scale) => (
        <>
          {slots.targets.map((slot, i) => (
            <Handle
              key={i}
              castKey={i}
              slot={slot}
              scale={scale}
              label={t('studio.preview.target', { n: i + 1 })}
            />
          ))}
          <Handle
            castKey="actor"
            slot={slots.actor}
            scale={scale}
            label={t('studio.preview.actor')}
          />
        </>
      )}
    />
  )
}

function playSound(assetId: string, volume: number) {
  const url = libraryAssetSource.peek(assetId)?.url
  if (!url) return
  const sound = new Audio(url)
  sound.volume = volume / 100
  void sound.play().catch(() => {})
}

function Sprite({
  slot,
  image,
  name,
  side,
  target = false,
}: {
  slot: Slot
  image: string | null
  name: string
  side: 'ally' | 'enemy'
  target?: boolean
}) {
  const url = useAssetUrl(image)
  return (
    <div
      data-target={target || undefined}
      className="absolute origin-bottom"
      style={{
        left: slot.x - SPRITE_BOX.width / 2,
        top: slot.y - SPRITE_BOX.height,
        width: SPRITE_BOX.width,
        height: SPRITE_BOX.height,
        scale: slot.scale,
        zIndex: slot.zIndex,
      }}
    >
      {url ? (
        <img
          src={url}
          alt=""
          draggable={false}
          className="h-full w-full object-contain object-bottom [image-rendering:pixelated]"
        />
      ) : (
        <PlaceholderSprite name={name} side={side} />
      )}
    </div>
  )
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
const within = (value: number, max: number) => Math.round(Math.min(Math.max(value, 0), max))

/** What the GM drags, in screen pixels over the stage. */
function Handle({
  castKey,
  slot,
  scale,
  label,
}: {
  castKey: CastKey
  slot: Slot
  scale: number
  label: string
}) {
  const { t } = useTranslation()
  const move = usePreviewCast((s) => s.move)
  const drag = useRef<{ x: number; y: number; from: Slot } | null>(null)
  const go = (x: number, y: number) =>
    move(castKey, { x: within(x, STAGE_WIDTH), y: within(y, STAGE_HEIGHT) })
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d || scale === 0) return
    go(d.from.x + (e.clientX - d.x) / scale, d.from.y + (e.clientY - d.y) / scale)
  }
  const end = () => {
    drag.current = null
  }
  const width = SPRITE_BOX.width * slot.scale * scale
  const height = SPRITE_BOX.height * slot.scale * scale
  return (
    <button
      type="button"
      aria-label={t('studio.preview.move', { name: label })}
      title={label}
      className="absolute cursor-move touch-none rounded-lg ring-white/40 hover:ring-1 focus-visible:outline-2 focus-visible:outline-indigo-400"
      style={{ left: slot.x * scale - width / 2, top: slot.y * scale - height, width, height }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, from: slot }
      }}
      onPointerMove={onMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(e) => {
        const by = ARROWS[e.key]
        if (!by) return
        e.preventDefault()
        const far = e.shiftKey ? 50 : 10
        go(slot.x + by[0] * far, slot.y + by[1] * far)
      }}
    />
  )
}
