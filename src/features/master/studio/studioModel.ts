import {
  ACTION_START_MS,
  createVisualClip,
  DEFAULT_MOTION,
  defaultMotion,
  MAX_EFFECT_MS,
  MIN_CLIP_MS,
  parseSource,
  pixelEffect,
  type Clip,
  type ClipSource,
  type ClipSpot,
  type MotionClip,
  type StudioEffect,
  type VisualClip,
} from '@/effects'

/** Times in the Studio go by hundredths of a second. */
export const TIME_STEP_MS = 10
const round = (ms: number) => Math.round(ms / TIME_STEP_MS) * TIME_STEP_MS
export const clampTime = (ms: number) => Math.min(Math.max(round(ms), 0), MAX_EFFECT_MS)

/** Pixel effects that belong to who acts more than to the target. */
const ON_ACTOR = new Set([
  'arcane/magic-circle-cast',
  'arcane/spell-charge',
  'fire/fire-breath',
  'fire/flamethrower',
  'ice/frost-breath',
  'lightning/charge-up',
  'projectiles/muzzle-pistol',
  'projectiles/muzzle-shotgun',
  'projectiles/muzzle-smg',
])
/** Drawn as something flying; so is every projectile that loops. */
const IN_FLIGHT = new Set(['fire/fireball', 'ice/ice-lance'])
const TRAVEL_MS = 500
const LOOP_MS = 1500
const FIELD_MS = { flash: 300, darken: 1500, shake: 500 } as const
/** A full darkening would hide everyone. */
const DARKEN_OPACITY = 60

/** Where a picture usually goes, and for how long: a good start, all of it can be changed. */
export function clipFor(source: ClipSource, startMs: number, videoMs: number | null): VisualClip {
  const { kind, name } = parseSource(source)
  const clip = (spot: ClipSpot, durationMs: number, opacity = 100) =>
    createVisualClip(crypto.randomUUID(), source, {
      spot,
      startMs: clampTime(startMs),
      durationMs: Math.min(Math.max(round(durationMs), MIN_CLIP_MS), MAX_EFFECT_MS),
      opacity,
    })
  if (kind === 'field') {
    return clip(
      'field',
      FIELD_MS[name as keyof typeof FIELD_MS],
      name === 'darken' ? DARKEN_OPACITY : 100,
    )
  }
  if (kind !== 'px') return clip('target', videoMs ?? 1000)
  const effect = pixelEffect(name)
  const flies = effect?.loop && effect.category === 'projectiles' && !ON_ACTOR.has(name)
  if (flies || IN_FLIGHT.has(name)) return clip('travel', TRAVEL_MS)
  const spot = ON_ACTOR.has(name) ? 'actor' : 'target'
  return clip(
    spot,
    effect?.loop ? Math.max(effect.durationMs, LOOP_MS) : (effect?.durationMs ?? 1000),
  )
}

export function newEffect(id: string, name: string): StudioEffect {
  return {
    id,
    name,
    type: null,
    clips: defaultMotion(1000),
    impactMs: ACTION_START_MS + 500,
    staggerMs: 0,
    multiple: false,
    updatedAt: 0,
  }
}

const isPicture = (clip: Clip) => clip.kind === 'visual' && clip.spot !== 'field'

/**
 * Adds a clip. The first picture also sets the pace: the impact goes where it is at its
 * strongest, and who acts waits for its end before stepping back.
 */
export function addClip(effect: StudioEffect, clip: Clip): StudioEffect {
  const next = { ...effect, clips: [...effect.clips, clip] }
  if (clip.kind !== 'visual' || !isPicture(clip) || effect.clips.some(isPicture)) return next
  const { kind, name } = parseSource(clip.source)
  const peak = kind === 'px' ? pixelEffect(name)?.peakMs : undefined
  const lands = clip.spot === 'travel' ? clip.durationMs : (peak ?? clip.durationMs / 2)
  const back = clip.startMs + clip.durationMs + DEFAULT_MOTION.holdMs
  return {
    ...next,
    impactMs: clampTime(clip.startMs + Math.min(lands, clip.durationMs)),
    clips: next.clips.map((c) =>
      c.kind === 'motion' && c.move === 'retreat' ? { ...c, startMs: clampTime(back) } : c,
    ),
  }
}

type Patch = Partial<Omit<VisualClip, 'id' | 'kind'>> | Partial<Omit<MotionClip, 'id' | 'kind'>>

export function patchClip(
  effect: StudioEffect,
  id: string,
  patch: Patch & { volume?: number; assetId?: string },
): StudioEffect {
  return {
    ...effect,
    clips: effect.clips.map((c) => (c.id === id ? ({ ...c, ...patch } as Clip) : c)),
  }
}

export const removeClip = (effect: StudioEffect, id: string): StudioEffect => ({
  ...effect,
  clips: effect.clips.filter((c) => c.id !== id),
})

export const lengthOf = (clip: Clip): number => (clip.kind === 'sound' ? 0 : clip.durationMs)

export const clampLength = (startMs: number, ms: number) =>
  Math.min(Math.max(round(ms), MIN_CLIP_MS), MAX_EFFECT_MS - startMs)

/** The rows of the timeline: movements share one, everything else has its own. */
export function rowsOf(clips: readonly Clip[]): Clip[][] {
  const moves = clips.filter((c) => c.kind === 'motion')
  const rest = [
    ...clips.filter((c) => c.kind === 'visual'),
    ...clips.filter((c) => c.kind === 'sound'),
  ]
  return [...(moves.length > 0 ? [moves] : []), ...rest.map((c) => [c])]
}

/** Seconds as the GM reads them, e.g. 1,25. */
export const seconds = (ms: number, language: string): string =>
  (ms / 1000).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
