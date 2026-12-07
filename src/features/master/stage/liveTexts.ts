import type { ShowCommand, ShowState, TextOverlay } from '@/domain'

/** Texts the GM can toggle now: those of the scene on air, while it is on the screen. */
export function liveTexts(show: ShowState): TextOverlay[] {
  return show.mode === 'scene' ? (show.live?.texts ?? []) : []
}

/** At least one text of the live scene is on screen. */
export function anyTextVisible(show: ShowState): boolean {
  return liveTexts(show).some((t) => show.textVisibility[t.id] === true)
}

/** Shows or hides the n-th text (from 0) of the live scene; null when there is none. */
export function toggleTextAt(show: ShowState, index: number): ShowCommand | null {
  const text = liveTexts(show)[index]
  if (!text) return null
  return {
    type: 'SET_TEXT_VISIBLE',
    textId: text.id,
    visible: show.textVisibility[text.id] !== true,
  }
}

/** "T": hides every text if any is on screen, else shows them all. */
export function toggleAllTexts(show: ShowState): ShowCommand[] {
  const visible = !anyTextVisible(show)
  return liveTexts(show)
    .filter((t) => (show.textVisibility[t.id] === true) !== visible)
    .map((t) => ({ type: 'SET_TEXT_VISIBLE', textId: t.id, visible }))
}

/** Sizes offered for the quick text, as the GM thinks of them. */
export const QUICK_TEXT_SIZES = [
  { key: 'small', px: 48 },
  { key: 'medium', px: 72 },
  { key: 'large', px: 112 },
] as const
