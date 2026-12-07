import { FIELD_HEIGHT, FIELD_WIDTH, type TextAnchor, type TextStyle } from '@/domain'

/** Where the anchor sits in the text box, as fractions of its width and height. */
export function anchorFractions(anchor: TextAnchor): { fx: number; fy: number } {
  const fx = anchor.endsWith('left') ? 0 : anchor.endsWith('right') ? 1 : 0.5
  const fy = anchor.startsWith('top') ? 0 : anchor.startsWith('bottom') ? 1 : 0.5
  return { fx, fy }
}

/** The anchor that keeps a text's alignment: left-aligned text grows from its left edge. */
export function anchorForAlign(anchor: TextAnchor, align: TextStyle['align']): TextAnchor {
  const row = anchor.startsWith('top') ? 'top' : anchor.startsWith('bottom') ? 'bottom' : ''
  const column = align === 'center' ? '' : align
  if (row && column) return `${row}-${column}` as TextAnchor
  return (row || column || 'center') as TextAnchor
}

/** Margin kept between a text and the stage edge before it wraps. */
export const TEXT_EDGE_MARGIN = 48
const MIN_TEXT_WIDTH = 320

/** How wide a text may grow before it wraps, so it stays on the stage. */
export function maxTextWidth(x: number, anchor: TextAnchor): number {
  const { fx } = anchorFractions(anchor)
  const room = fx === 0 ? FIELD_WIDTH - x : fx === 1 ? x : 2 * Math.min(x, FIELD_WIDTH - x)
  return Math.max(MIN_TEXT_WIDTH, room - 2 * TEXT_EDGE_MARGIN)
}

/** Where the quick text sits: centred on the lower third, like a subtitle. */
export const QUICK_TEXT_POSITION = { x: FIELD_WIDTH / 2, y: Math.round(FIELD_HEIGHT * 0.8) }
