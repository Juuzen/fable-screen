import { STAGE_HEIGHT } from '../stage/stageScale'

/**
 * Geometry of the side HUD, in stage px: enemies in a column on the left, the party on the right,
 * both vertically centred, so the middle of the stage belongs to the scene.
 */

/** Distance of each HUD column from the stage edge. */
export const HUD_MARGIN = 20
/** Outer width of both columns (equal, so the free area stays centred on the stage). */
export const HUD_COLUMN_WIDTH = 340
/** Border (3px) plus padding (12px) of a JRPG window holding slots or cards. */
const WINDOW_INSET = 15
/** Height available to the slots inside a full-height column. */
export const HUD_INNER_HEIGHT = STAGE_HEIGHT - 2 * HUD_MARGIN - 2 * WINDOW_INSET

/** Width of a party slot or enemy card inside a column. */
export const HUD_SLOT_WIDTH = HUD_COLUMN_WIDTH - 2 * WINDOW_INSET

/** Stage x where the free area between the two columns starts (it ends at the mirror point). */
export const HUD_FREE_LEFT = HUD_MARGIN + HUD_COLUMN_WIDTH

export const PARTY_GAP = 12
export const ENEMY_GAP = 10

/** Height of a party card when there is room: the classic portrait card. */
const PARTY_CARD_HEIGHT = 232
/** Below this, a portrait card gets too cramped and the slot becomes a compact row. */
export const PARTY_CARD_MIN_HEIGHT = 180

export type PartySlotVariant = 'card' | 'row'

/** Height and shape of each party slot, so that `count` slots always fit the column. */
export function partySlotLayout(count: number): { height: number; variant: PartySlotVariant } {
  const n = Math.max(count, 1)
  const fit = Math.floor((HUD_INNER_HEIGHT - (n - 1) * PARTY_GAP) / n)
  const height = Math.min(PARTY_CARD_HEIGHT, fit)
  return { height, variant: height < PARTY_CARD_MIN_HEIGHT ? 'row' : 'card' }
}

/** Most enemy cards stacked in one column; beyond that the window grows a second column. */
export const ENEMY_ROWS_PER_COLUMN = 10

/** Columns and rows of the enemy grid, filled top to bottom, then left to right. */
export function enemyGrid(count: number): { columns: number; rows: number } {
  const n = Math.max(count, 1)
  const columns = Math.ceil(n / ENEMY_ROWS_PER_COLUMN)
  return { columns, rows: Math.ceil(n / columns) }
}
