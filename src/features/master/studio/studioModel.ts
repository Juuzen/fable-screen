import {
  MAX_EFFECT_MS,
  MIN_CLIP_MS,
  roundTime,
  type Clip,
  type MotionClip,
  type StudioEffect,
  type VisualClip,
} from '@/effects'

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
  Math.min(Math.max(roundTime(ms), MIN_CLIP_MS), MAX_EFFECT_MS - startMs)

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
