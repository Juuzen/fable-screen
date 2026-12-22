/**
 * Drag and drop in the Regia. Draggable ids carry what they are: `area:<id>` for an area of
 * the column, `scene:<id>` for a scene card of the open area.
 */
/** Stands for "no area" where the Regia needs an id: a row, a drop target, a select. */
export const NO_AREA = 'none'

export const areaDragId = (id: string) => `area:${id}`
export const sceneDragId = (id: string) => `scene:${id}`

function parseDragId(dragId: string): { type: 'area' | 'scene'; id: string } | null {
  const match = /^(area|scene):(.+)$/.exec(dragId)
  return match ? { type: match[1] as 'area' | 'scene', id: match[2]! } : null
}

export type DropPlan =
  /** The areas in their new order. */
  | { type: 'reorderAreas'; ids: string[] }
  /** A scene to a position of an area: its own (reorder) or another (move, at the end). */
  | { type: 'moveScene'; sceneId: string; areaId: string; index: number }

type Layout = {
  /** The areas, in order. */
  areaIds: readonly string[]
  /** The open area and its scenes, in order. */
  openAreaId: string | null
  sceneIds: readonly string[]
}

/** What dropping `active` on `over` does; null when it does nothing. */
export function planDrop(active: string, over: string | null, layout: Layout): DropPlan | null {
  const from = parseDragId(active)
  const to = over === null ? null : parseDragId(over)
  if (!from || !to || from.id === to.id) return null

  if (from.type === 'area' && to.type === 'area') {
    const ids = layout.areaIds.filter((id) => id !== from.id)
    const at = layout.areaIds.indexOf(to.id)
    if (at < 0 || !layout.areaIds.includes(from.id)) return null
    ids.splice(at, 0, from.id)
    return { type: 'reorderAreas', ids }
  }

  if (from.type === 'scene' && to.type === 'scene' && layout.openAreaId) {
    const index = layout.sceneIds.indexOf(to.id)
    if (index < 0) return null
    return { type: 'moveScene', sceneId: from.id, areaId: layout.openAreaId, index }
  }

  if (from.type === 'scene' && to.type === 'area' && to.id !== layout.openAreaId) {
    // Dropped on another area: it goes at the end of it (the library clamps the index).
    return { type: 'moveScene', sceneId: from.id, areaId: to.id, index: Number.MAX_SAFE_INTEGER }
  }
  return null
}

/**
 * The scene selected when the GM has picked none in this area: the one after the scene on air
 * (the next beat of the story), else the first one not on air. So "Manda in onda" is always
 * one press away.
 */
export function defaultSelection<S extends { id: string }>(
  scenes: readonly S[],
  liveId: string | null,
): S | null {
  const live = scenes.findIndex((s) => s.id === liveId)
  if (live >= 0 && live + 1 < scenes.length) return scenes[live + 1]!
  return scenes.find((s) => s.id !== liveId) ?? null
}

export type GridStep = 'left' | 'right' | 'up' | 'down'

/**
 * The scene the arrow keys select next in a grid of `count` scenes laid out in `columns`
 * columns. With nothing selected, any arrow starts from the first scene. The edges stop.
 */
export function stepInGrid(
  current: number,
  step: GridStep,
  count: number,
  columns: number,
): number | null {
  if (count === 0) return null
  if (current < 0) return 0
  const delta = { left: -1, right: 1, up: -columns, down: columns }[step]
  const next = current + delta
  return next >= 0 && next < count ? next : current
}
