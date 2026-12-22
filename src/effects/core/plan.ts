import { PIXEL_SCALE, pixelEffect } from './pixelEffects'
import {
  isPerTarget,
  parseSource,
  type ClipSource,
  type MotionClip,
  type StudioEffect,
  type VisualClip,
} from './model'

/** Someone on the stage: where they stand and the middle of their body, in stage px. */
export type Body = { x: number; feetY: number; bodyY: number }
type Point = { x: number; y: number }

/** A clip in its place on the stage, on the clock of the whole sequence. */
export type PlacedClip = {
  key: string
  source: ClipSource
  startMs: number
  endMs: number
  from: Point
  /** Where it gets to at its end, for a clip in transit; null = it stays. */
  to: Point | null
  /** Degrees, clockwise. */
  angle: number
  /** Mirrored left to right, before turning. */
  mirrored: boolean
  /** Turned over top to bottom: a clip flying left stays the right way up. */
  upsideDown: boolean
  scale: number
  opacity: number
  palette: string[] | null
  /** Tells copies of the same effect apart. */
  seed: number
}

/** Everything that happens during an action, ready to be played. All times from its start. */
export type EffectPlan = {
  totalMs: number
  clips: PlacedClip[]
  moves: Pick<MotionClip, 'move' | 'startMs' | 'durationMs'>[]
  sounds: { atMs: number; assetId: string; volume: number }[]
  /** When the outcome lands on each target, in their order. */
  impacts: number[]
}

type Cast = {
  /** null = nobody acts: no movement, nothing on them, nothing in transit. */
  actor: Body | null
  targets: readonly Body[]
  stage: { width: number; height: number }
}

/** After the last thing happens, before the sequence is over. */
const TAIL_MS = 100

/** Lays an effect prepared for one actor and one target over those who are really there. */
export function planEffect(effect: StudioEffect, { actor, targets, stage }: Cast): EffectPlan {
  // Pictures are drawn for an action going right: one going left mirrors them.
  const mean = targets.reduce((sum, b) => sum + b.x, 0) / Math.max(targets.length, 1)
  const leftwards = actor !== null && targets.length > 0 && mean < actor.x
  const side = leftwards ? -1 : 1

  const pointOn = (body: Body, clip: VisualClip): Point => ({
    x: body.x + clip.x * side,
    y: (anchorOf(clip.source) === 'feet' ? body.feetY : body.bodyY) + clip.y,
  })
  const field: Body = { x: stage.width / 2, feetY: stage.height * 0.8, bodyY: stage.height / 2 }

  const place = (clip: VisualClip, target: Body | undefined, i: number): PlacedClip[] => {
    const startMs = clip.startMs + i * effect.staggerMs
    const base = {
      key: `${clip.id}:${i}`,
      source: clip.source,
      startMs,
      endMs: startMs + clip.durationMs,
      scale: clip.scale,
      opacity: clip.opacity / 100,
      palette: clip.palette,
      seed: i,
    }
    if (clip.spot === 'travel') {
      if (!actor || !target) return []
      const from = pointOn({ ...actor, feetY: actor.bodyY }, clip)
      const to = pointOn({ ...target, feetY: target.bodyY }, clip)
      const heading = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI
      const back = to.x < from.x
      const angle = heading + (back ? -clip.rotation : clip.rotation)
      return [{ ...base, from, to, angle, mirrored: clip.flip, upsideDown: back }]
    }
    const body = clip.spot === 'field' ? field : clip.spot === 'actor' ? actor : target
    if (!body) return []
    // A blow is drawn from who strikes: on the target, it starts that much before it.
    const back = clip.spot === 'target' ? reachOf(clip.source) * clip.scale : 0
    const ahead = clip.flip ? -side : side
    const point = pointOn(body, clip)
    return [
      {
        ...base,
        from: { x: point.x - back * ahead, y: point.y },
        to: null,
        angle: clip.rotation * side,
        mirrored: clip.flip !== leftwards,
        upsideDown: false,
      },
    ]
  }

  const clips: PlacedClip[] = []
  const sounds: EffectPlan['sounds'] = []
  const moves: EffectPlan['moves'] = []
  for (const clip of effect.clips) {
    if (clip.kind === 'motion') {
      if (actor) moves.push(clip)
    } else if (clip.kind === 'sound') {
      const times = clip.spot === 'target' ? targets.length : 1
      for (let i = 0; i < times; i++) {
        const atMs = clip.startMs + i * effect.staggerMs
        sounds.push({ atMs, assetId: clip.assetId, volume: clip.volume })
      }
    } else if (isPerTarget(clip.spot)) {
      targets.forEach((target, i) => clips.push(...place(clip, target, i)))
    } else {
      clips.push(...place(clip, undefined, 0))
    }
  }
  // The dark falls behind the pictures: they are what it is there to bring out.
  clips.sort((a, b) => Number(b.source === 'field:darken') - Number(a.source === 'field:darken'))
  const impacts = targets.map((_, i) => effect.impactMs + i * effect.staggerMs)
  return actor
    ? withEnd({ clips, sounds, moves, impacts })
    : withEnd(sooner({ clips, sounds, moves, impacts }))
}

type Parts = Omit<EffectPlan, 'totalMs'>

/** Nobody steps forward: what is left does not wait for a movement that is not there. */
function sooner(parts: Parts): Parts {
  const starts = [...parts.clips.map((c) => c.startMs), ...parts.sounds.map((s) => s.atMs)]
  const lead = Math.min(...starts, ...parts.impacts)
  if (!Number.isFinite(lead)) return parts
  return {
    moves: parts.moves,
    clips: parts.clips.map((c) => ({ ...c, startMs: c.startMs - lead, endMs: c.endMs - lead })),
    sounds: parts.sounds.map((s) => ({ ...s, atMs: s.atMs - lead })),
    impacts: parts.impacts.map((ms) => ms - lead),
  }
}

function withEnd(parts: Parts): EffectPlan {
  const ends = [
    ...parts.clips.map((c) => c.endMs),
    ...parts.moves.map((m) => m.startMs + m.durationMs),
    ...parts.sounds.map((s) => s.atMs),
    ...parts.impacts.map((ms) => ms + TAIL_MS),
  ]
  return { ...parts, totalMs: Math.max(0, ...ends) }
}

function reachOf(source: ClipSource): number {
  const { kind, name } = parseSource(source)
  return kind === 'px' ? (pixelEffect(name)?.reach ?? 0) * PIXEL_SCALE : 0
}

function anchorOf(source: ClipSource): 'feet' | 'body' {
  const { kind, name } = parseSource(source)
  return kind === 'px' ? (pixelEffect(name)?.anchor ?? 'body') : 'body'
}

/** Where a clip is at a moment of the sequence. */
export function positionAt(clip: PlacedClip, ms: number): Point {
  if (!clip.to) return clip.from
  const u = Math.min(Math.max((ms - clip.startMs) / (clip.endMs - clip.startMs), 0), 1)
  return {
    x: clip.from.x + (clip.to.x - clip.from.x) * u,
    y: clip.from.y + (clip.to.y - clip.from.y) * u,
  }
}

export const isOn = (clip: PlacedClip, ms: number): boolean => ms >= clip.startMs && ms < clip.endMs

/** How far the whole field is thrown at a moment, for the shakes in a plan. */
export function shakeAt(plan: EffectPlan, ms: number): { x: number; y: number } {
  let x = 0
  let y = 0
  for (const clip of plan.clips) {
    if (clip.source !== 'field:shake' || !isOn(clip, ms)) continue
    const u = (ms - clip.startMs) / (clip.endMs - clip.startMs)
    const reach = 26 * clip.scale * clip.opacity * (1 - u)
    x += Math.sin(ms / 21) * reach
    y += Math.cos(ms / 17) * reach * 0.6
  }
  return { x, y }
}

/** What who acts looks like at a moment: how far forward (0–1), and whether gathering strength. */
export function stanceAt(plan: EffectPlan, ms: number): { forward: number; casting: boolean } {
  let forward = 0
  let casting = false
  for (const { move, startMs, durationMs } of plan.moves.toSorted(
    (a, b) => a.startMs - b.startMs,
  )) {
    if (ms < startMs) break
    if (move === 'cast') {
      casting = ms < startMs + durationMs
    } else {
      const u = Math.min(1, (ms - startMs) / durationMs)
      const eased = u * u * (3 - 2 * u)
      const to = move === 'advance' ? 1 : 0
      forward += (to - forward) * eased
    }
  }
  return { forward, casting }
}
