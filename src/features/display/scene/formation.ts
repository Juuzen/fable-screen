import type { Combatant, Side } from '@/domain'

import { HUD_FREE_LEFT } from '../hud/hudLayout'
import { STAGE_WIDTH } from '../stage/stageScale'
import { SPRITE_BOX } from './spriteBox'

/**
 * A combatant's anchor on the stage: bottom-centre of the sprite ("feet"), in stage px,
 * with its size, clockwise rotation in degrees (around the feet) and stacking order.
 */
export type Slot = { x: number; y: number; scale: number; rotation: number; zIndex: number }

const MAX_SCALE = 1.05

/**
 * Tunables of the battlefield, in logical stage pixels (1920×1080). The HUD lives in two side
 * columns, so the automatic formation keeps to the free area between them and uses its full height.
 */
export const FIELD = {
  /** Vertical band where feet can be placed: enemy nameplates stay below the action banner. */
  top: 360,
  bottom: 980,
  /** Distance of the front column from the stage centre (room for the actor's step forward). */
  frontOffset: 170,
  columnGap: 220,
  /** Horizontal shift per row, for the classic JRPG diagonal. */
  stagger: 70,
  maxPerColumn: 4,
  /** Closest a sprite's anchor may get to the stage edge: clear of the HUD column by half a sprite. */
  edgeMargin: HUD_FREE_LEFT + Math.ceil((SPRITE_BOX.width * MAX_SCALE) / 2) + 15,
  /** Rows lower on screen are "closer" and drawn slightly bigger. */
  minScale: 0.9,
  maxScale: MAX_SCALE,
} as const

/**
 * Computes the slots of one side, front column first. Enemies stand on the left,
 * the party on the right (mirrored). Pure: the same input always yields the same layout.
 */
export function formationSlots(count: number, side: Side): Slot[] {
  if (count <= 0) return []
  const columns = Math.ceil(count / FIELD.maxPerColumn)
  const perColumn = Math.ceil(count / columns)
  const centre = STAGE_WIDTH / 2
  const direction = side === 'enemy' ? -1 : 1

  // Large groups would overflow the stage: compress column gap and stagger to fit.
  const spread = (columns - 1) * FIELD.columnGap + (perColumn - 1) * FIELD.stagger
  const room = centre - FIELD.edgeMargin - FIELD.frontOffset
  const squeeze = spread > room ? room / spread : 1

  return Array.from({ length: count }, (_, i) => {
    const column = Math.floor(i / perColumn)
    const row = i % perColumn
    const rowsInColumn = Math.min(perColumn, count - column * perColumn)

    // Spread rows evenly; odd (back) columns shift a quarter step so sprites peek between rows.
    const step = (FIELD.bottom - FIELD.top) / rowsInColumn
    const offset = column % 2 === 1 ? step / 4 : 0
    const y = Math.round(FIELD.top + step * (row + 0.5) + offset)

    const distance = FIELD.frontOffset + (column * FIELD.columnGap + row * FIELD.stagger) * squeeze
    const x = Math.round(centre + direction * distance)

    const depth = (y - FIELD.top) / (FIELD.bottom - FIELD.top)
    const scale = FIELD.minScale + (FIELD.maxScale - FIELD.minScale) * depth

    return { x, y, scale: Math.round(scale * 1000) / 1000, rotation: 0, zIndex: y }
  })
}

/** Stacking distance between two depth layers: more than the stage is tall. */
export const DEPTH_LAYER_STEP = 2000

/** Lower feet draw in front; a manual depth layer outranks any position. */
export function stackingOrder(y: number, depth: number | null): number {
  return Math.round(y) + (depth ?? 0) * DEPTH_LAYER_STEP
}

/**
 * The slots of one side: the automatic formation (as many slots as combatants), replaced by
 * the scene layout where a combatant has one. Same order as `combatants`.
 */
export function resolveSlots(
  combatants: readonly Pick<Combatant, 'placement' | 'depth'>[],
  side: Side,
): Slot[] {
  const auto = formationSlots(combatants.length, side)
  return combatants.map((c, i) => {
    const { x, y, scale, rotation } = c.placement ?? auto[i]!
    return { x, y, scale, rotation, zIndex: stackingOrder(y, c.depth) }
  })
}
