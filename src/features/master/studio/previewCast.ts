import { create } from 'zustand'

import type { AssetId } from '@/domain'
import { formationSlots, type Slot } from '@/features/display'

export type Acting = 'party' | 'enemies'
export const MAX_PREVIEW_TARGETS = 6

/** Someone in the preview: who acts, or a target by its number. */
export type CastKey = 'actor' | number
type Point = { x: number; y: number }

/** Who stands in the Studio's preview, and where. Kept while the app is open, never saved. */
type PreviewCast = {
  acting: Acting
  targets: number
  /** For effects with several blows. */
  hits: number
  /** Those moved by hand; the others stand as in a battle. */
  moved: Partial<Record<string, Point>>
  actorImage: AssetId | null
  targetImage: AssetId | null
  arrange: (acting: Acting) => void
  move: (key: CastKey, to: Point) => void
  set: (
    changes: Partial<Pick<PreviewCast, 'targets' | 'hits' | 'actorImage' | 'targetImage'>>,
  ) => void
}

export const usePreviewCast = create<PreviewCast>()((set) => ({
  acting: 'party',
  targets: 1,
  hits: 3,
  moved: {},
  actorImage: null,
  targetImage: null,
  arrange: (acting) => set({ acting, moved: {} }),
  move: (key, to) => set((s) => ({ moved: { ...s.moved, [key]: to } })),
  set: (changes) => set(changes),
}))

export function castSlots({
  acting,
  targets,
  moved,
}: Pick<PreviewCast, 'acting' | 'targets' | 'moved'>): { actor: Slot; targets: Slot[] } {
  const place = (slot: Slot, key: CastKey): Slot => {
    const to = moved[key]
    return to ? { ...slot, ...to, zIndex: Math.round(to.y) } : slot
  }
  const party = acting === 'party'
  return {
    actor: place(formationSlots(1, party ? 'ally' : 'enemy')[0]!, 'actor'),
    targets: formationSlots(targets, party ? 'enemy' : 'ally').map(place),
  }
}
