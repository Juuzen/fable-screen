import { FIELD_HEIGHT, FIELD_WIDTH, type TextOverlay } from '@/domain'

import { NO_GUIDES, snapPoint, type Guides } from '../layout/snapping'

/** Inner margin of the stage, the usual title-safe area. */
export const SAFE_MARGIN = 96

/** Vertical lines a text's anchor snaps to: centre, thirds, safe edges. */
export const TEXT_SNAP_LINES = [
  FIELD_WIDTH / 2,
  FIELD_WIDTH / 3,
  (FIELD_WIDTH * 2) / 3,
  SAFE_MARGIN,
  FIELD_WIDTH - SAFE_MARGIN,
] as const

/** Horizontal lines a text's anchor snaps to: middle, thirds, safe edges. */
export const TEXT_SNAP_ROWS = [
  FIELD_HEIGHT / 2,
  FIELD_HEIGHT / 3,
  (FIELD_HEIGHT * 2) / 3,
  SAFE_MARGIN,
  FIELD_HEIGHT - SAFE_MARGIN,
] as const

/** How close (in screen px) the pointer must come to a line to snap. */
export const TEXT_SNAP_PX = 8

type Point = { x: number; y: number }

export function clampToStage({ x, y }: Point): Point {
  return {
    x: Math.round(Math.min(Math.max(x, 0), FIELD_WIDTH)),
    y: Math.round(Math.min(Math.max(y, 0), FIELD_HEIGHT)),
  }
}

/**
 * Where a dragged text's anchor lands: on the stage lines or in line with another text, when
 * close enough; anywhere with Alt held. `zoom` is screen px per stage px.
 */
export function snapText(
  target: Point,
  others: readonly Pick<TextOverlay, 'position'>[],
  { free, zoom }: { free: boolean; zoom: number },
): Point & { guides: Guides } {
  const clamped = clampToStage(target)
  if (free) return { ...clamped, guides: NO_GUIDES }
  const snapped = snapPoint(clamped, {
    others: others.map((o) => o.position),
    lines: TEXT_SNAP_LINES,
    rows: TEXT_SNAP_ROWS,
    guides: true,
    grid: null,
    threshold: TEXT_SNAP_PX / Math.max(zoom, 0.01),
  })
  return { ...clampToStage(snapped), guides: snapped.guides }
}

const NUDGES: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** Arrow keys move a text by 1 stage px, 10 with Shift; null for any other key. */
export function nudge(position: Point, key: string, big: boolean): Point | null {
  const step = NUDGES[key]
  if (!step) return null
  const by = big ? 10 : 1
  return clampToStage({ x: position.x + step.x * by, y: position.y + step.y * by })
}

/** Durations offered for the auto-hide, in seconds. */
export const AUTO_HIDE_CHOICES = [3, 5, 8, 10, 15, 30, 60] as const
