import { parseSource, type Clip, type StudioEffect } from './model'

type MapAsset = (id: string) => string | null

/**
 * Every library file an effect uses, and what each becomes: itself, another, or null, and then
 * the clip that needed it goes. The same object comes back when nothing changes.
 */
export function mapEffectAssets(effect: StudioEffect, map: MapAsset): StudioEffect {
  let changed = false
  const through = (used: string): string | null => {
    const next = map(used)
    if (next !== used) changed = true
    return next
  }
  const clips = effect.clips.flatMap((clip): Clip[] => {
    if (clip.kind === 'sound') {
      const assetId = through(clip.assetId)
      return assetId ? [{ ...clip, assetId }] : []
    }
    if (clip.kind !== 'visual' || parseSource(clip.source).kind !== 'video') return [clip]
    const assetId = through(parseSource(clip.source).name)
    return assetId ? [{ ...clip, source: `video:${assetId}` }] : []
  })
  return changed ? { ...effect, clips } : effect
}
