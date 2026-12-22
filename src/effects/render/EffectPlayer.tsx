import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react'

import { actionLoader } from '../catalog'
import { parseSource, type DrawingName } from '../core/model'
import { PIXEL_SCALE, pixelEffect } from '../core/pixelEffects'
import { isOn, positionAt, type EffectPlan, type PlacedClip } from '../core/plan'
import {
  clearFrame,
  composite,
  createFrame,
  createFx,
  type EffectModule,
  type Fx,
} from '../pixelfx/core/index.js'
import { DRAWING_BOX, type DrawingProps } from './drawingBox'
import { ClipStartContext, TickContext, useTick, type Draw } from './ticker'
import { Fire, Ice, Impact, Light, Shadow, Slash, Thunder } from './drawings'

/** How finely an effect that has to be brought forward is recomputed. */
const CATCH_UP_STEP = 1 / 30
/** Redrawn at most this often: it is what the effects are made for. */
const MIN_FRAME_MS = 28
const FADE_MS = 250

/** The time of the sequence being played, in ms; it may stand still, or go back (the Studio). */
export type EffectClock = { now: () => number }

function PixelClip({ clip, name }: { clip: PlacedClip; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const module = useRef<EffectModule | null>(null)
  const fx = useRef<Fx | null>(null)
  const drawnAt = useRef(-Infinity)
  const info = pixelEffect(name)
  const load = actionLoader(name)
  // A loop, or one stopped before its end, fades away; what flies vanishes where it hits.
  const cut =
    !clip.to && (info?.loop || clip.endMs - clip.startMs < (info?.durationMs ?? 0) - FADE_MS)

  useEffect(() => {
    let stale = false
    load?.().then(
      (m) => {
        if (!stale) module.current = m
      },
      (error: unknown) => console.error('Could not load an effect', name, error),
    )
    return () => {
      stale = true
    }
  }, [load, name])

  useTick((ms) => {
    const context = canvas.current?.getContext('2d')
    if (!context || !module.current || !info || Math.abs(ms - drawnAt.current) < MIN_FRAME_MS)
      return
    const seconds = Math.max(0, ms - clip.startMs) / 1000
    // Going back means starting over: the effects only know how to go forward.
    if (!fx.current || ms < drawnAt.current) {
      const options = {
        ...(clip.palette && { palette: clip.palette }),
        ...seedOf(module.current, clip),
      }
      fx.current = createFx(module.current, { ...options, ...info.origin })
    }
    drawnAt.current = ms
    while (fx.current.t < seconds - 1e-6) {
      fx.current.update(Math.min(CATCH_UP_STEP, seconds - fx.current.t))
    }
    const frame = createdFrame(context, info.width, info.height)
    clearFrame(frame.frame)
    fx.current.draw(frame.frame)
    composite(frame.frame, frame.image.data, null)
    context.putImageData(frame.image, 0, 0)
    if (cut && canvas.current) {
      canvas.current.style.opacity = String(Math.min(1, Math.max(0, clip.endMs - ms) / FADE_MS))
    }
  })

  if (!info) return null
  return (
    <canvas
      ref={canvas}
      width={info.width}
      height={info.height}
      className="absolute max-w-none"
      style={{
        left: -info.origin.x * PIXEL_SCALE,
        top: -info.origin.y * PIXEL_SCALE,
        width: info.width * PIXEL_SCALE,
        height: info.height * PIXEL_SCALE,
        imageRendering: 'pixelated',
      }}
    />
  )
}

/** Copies of an effect on several targets are not identical twins. */
function seedOf(module: EffectModule, { seed }: PlacedClip) {
  const own = module.meta.options?.seed
  return typeof own === 'number' && seed > 0 ? { seed: own + seed } : {}
}

const frames = new WeakMap<
  CanvasRenderingContext2D,
  { frame: ReturnType<typeof createFrame>; image: ImageData }
>()
function createdFrame(context: CanvasRenderingContext2D, width: number, height: number) {
  let made = frames.get(context)
  if (!made) {
    made = { frame: createFrame(width, height), image: context.createImageData(width, height) }
    frames.set(context, made)
  }
  return made
}

const DRAWINGS: Record<DrawingName, ComponentType<DrawingProps>> = {
  slash: Slash,
  impact: Impact,
  fire: Fire,
  ice: Ice,
  thunder: Thunder,
  light: Light,
  shadow: Shadow,
}

function Centred({ children }: { children: ReactNode }) {
  const style = {
    left: -DRAWING_BOX / 2,
    top: -DRAWING_BOX / 2,
    width: DRAWING_BOX,
    height: DRAWING_BOX,
  }
  return (
    <div className="absolute" style={style}>
      {children}
    </div>
  )
}

function VideoClip({ clip, url }: { clip: PlacedClip; url: string }) {
  const video = useRef<HTMLVideoElement>(null)
  // The clock leads: a video that is late, or was moved to another time, catches up.
  useTick((ms) => {
    const element = video.current
    if (!element || element.readyState < 2) return
    const seconds = Math.max(0, ms - clip.startMs) / 1000
    if (Math.abs(element.currentTime - seconds) > 0.2) element.currentTime = seconds
  })
  return (
    <video
      ref={video}
      src={url}
      autoPlay
      muted
      playsInline
      className="h-full w-full object-contain"
    />
  )
}

function FieldClip({ clip, name }: { clip: PlacedClip; name: string }) {
  const box = useRef<HTMLDivElement>(null)
  const length = clip.endMs - clip.startMs
  useTick((ms) => {
    if (!box.current) return
    const u = Math.min(Math.max((ms - clip.startMs) / length, 0), 1)
    // A flash jumps up and dies away; the darkness comes and goes softly.
    const strength = name === 'flash' ? (1 - u) ** 2 : Math.min(1, u * 5, (1 - u) * 5)
    box.current.style.opacity = String(strength * clip.opacity)
  })
  const color = clip.palette?.at(-1) ?? (name === 'flash' ? '#ffffff' : '#02010a')
  return <div ref={box} className="absolute inset-0" style={{ background: color, opacity: 0 }} />
}

type Props = {
  plan: EffectPlan
  clock: EffectClock
  /** Finds the address of a video of the library, and draws nothing until it has it. */
  Video: ComponentType<{ assetId: string; children: (url: string) => ReactNode }>
}

/**
 * Plays the pictures of a plan in stage coordinates, following the clock. Sounds, movements and
 * impacts belong to whoever holds the clock. A shake is theirs too (see shakeAt).
 */
export function EffectPlayer({ plan, clock, Video }: Props) {
  const [draws] = useState(() => new Set<Draw>())
  const root = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    let request = 0
    let shown = ''
    const tick = () => {
      request = requestAnimationFrame(tick)
      const ms = clock.now()
      const keys = plan.clips.filter((c) => isOn(c, ms)).map((c) => c.key)
      const next = keys.join('|')
      if (next !== shown) {
        shown = next
        setOn(new Set(keys))
      }
      for (const draw of draws) draw(ms)
    }
    tick()
    return () => cancelAnimationFrame(request)
  }, [plan, clock, draws])

  return (
    <TickContext value={draws}>
      <div
        ref={root}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        data-testid="effect-player"
      >
        {plan.clips
          .filter((clip) => on.has(clip.key))
          .map((clip) => (
            <ClipOnStage key={lookOf(clip)} clip={clip} Video={Video} />
          ))}
      </div>
    </TickContext>
  )
}

/** A clip that looks different, or starts at another time, is drawn from scratch. */
const lookOf = ({ key, source, startMs, palette }: PlacedClip) =>
  [key, source, startMs, palette?.join('')].join('|')

function ClipOnStage({ clip, Video }: { clip: PlacedClip; Video: Props['Video'] }) {
  const { kind, name } = parseSource(clip.source)
  const box = useRef<HTMLDivElement>(null)
  useTick((ms) => {
    if (!clip.to || !box.current) return
    const { x, y } = positionAt(clip, ms)
    box.current.style.left = `${x}px`
    box.current.style.top = `${y}px`
  })
  if (kind === 'field') return name === 'shake' ? null : <FieldClip clip={clip} name={name} />

  const Drawing = kind === 'svg' ? DRAWINGS[name as DrawingName] : null
  const style: CSSProperties = {
    left: clip.from.x,
    top: clip.from.y,
    opacity: clip.opacity,
    transform: `rotate(${clip.angle}deg) scale(${clip.mirrored ? -clip.scale : clip.scale}, ${
      clip.upsideDown ? -clip.scale : clip.scale
    })`,
  }
  return (
    <div
      ref={box}
      data-testid={`clip-${clip.key}`}
      data-source={clip.source}
      className="absolute h-0 w-0"
      style={style}
    >
      {kind === 'px' && <PixelClip clip={clip} name={name} />}
      {Drawing && (
        <Centred>
          <ClipStartContext value={clip.startMs}>
            <Drawing duration={(clip.endMs - clip.startMs) / 1000} fromSky={clip.from.y} />
          </ClipStartContext>
        </Centred>
      )}
      {kind === 'video' && (
        <Centred>
          <Video assetId={name}>{(url) => <VideoClip clip={clip} url={url} />}</Video>
        </Centred>
      )}
    </div>
  )
}
