import { create } from 'zustand'

/**
 * What the GM is looking at in the Regia: the open area and the selected scene. Selecting
 * never touches the player screen. Kept outside the page, so a trip to another section (an
 * editor, the battle) comes back to the same place.
 */
type RegiaState = {
  areaId: string | null
  sceneId: string | null
  openArea: (areaId: string) => void
  select: (sceneId: string | null) => void
  /** Opens the scene's area with the scene selected (e.g. back from its editor). */
  reveal: (areaId: string, sceneId: string) => void
  /**
   * Enter or double click on a battle: the preview of that scene presses its own primary
   * command (prepare, or start), once. Null when nothing is pending.
   */
  pressed: string | null
  press: (sceneId: string) => void
  clearPress: () => void
}

export const useRegia = create<RegiaState>()((set) => ({
  areaId: null,
  sceneId: null,
  openArea: (areaId) => set((s) => (s.areaId === areaId ? s : { areaId, sceneId: null })),
  select: (sceneId) => set({ sceneId }),
  reveal: (areaId, sceneId) => set({ areaId, sceneId }),
  pressed: null,
  press: (sceneId) => set({ sceneId, pressed: sceneId }),
  clearPress: () => set({ pressed: null }),
}))
