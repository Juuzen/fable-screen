import { ACTION_START_MS, simpleEffect, type StudioEffect } from './model'

/**
 * The video effects made before phase 25 (a video on each target, when the hit lands, a size, a
 * sound on impact), as compositions that play the same. Anything else comes back as it is.
 */
export function upgradeVideoEffect(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || !('videoAssetId' in value)) return value
  const old = value as {
    id: string
    name: string
    videoAssetId: string
    durationMs: number
    impactAt: number
    scale: number
    soundAssetId?: string | null
    updatedAt: number
  }
  const effect: StudioEffect = {
    ...simpleEffect(old.id, old.name, `video:${old.videoAssetId}`, old),
    updatedAt: old.updatedAt,
  }
  if (!old.soundAssetId) return effect
  const startMs = ACTION_START_MS + Math.round(old.durationMs * old.impactAt)
  return {
    ...effect,
    clips: [
      ...effect.clips,
      {
        id: 'sound',
        kind: 'sound',
        assetId: old.soundAssetId,
        spot: 'actor',
        startMs,
        volume: 100,
      },
    ],
  } satisfies StudioEffect
}
