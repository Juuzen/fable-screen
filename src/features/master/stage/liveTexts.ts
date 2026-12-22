import {
  HEADING_ID,
  type LiveHeading,
  type ShowCommand,
  type ShowState,
  type TextOverlay,
} from '@/domain'

/** Texts the GM can toggle now: those of the scene on air, while it is on the screen. */
export function liveTexts(show: ShowState): TextOverlay[] {
  return show.mode === 'scene' ? (show.live?.texts ?? []) : []
}

/** The title block the GM can toggle now, if the scene on air has one. */
export function liveHeading(show: ShowState): LiveHeading | null {
  return show.mode === 'scene' ? (show.live?.heading ?? null) : null
}

const toggleableIds = (show: ShowState): string[] => [
  ...(liveHeading(show) ? [HEADING_ID] : []),
  ...liveTexts(show).map((t) => t.id),
]

const toggle = (show: ShowState, textId: string): ShowCommand => ({
  type: 'SET_TEXT_VISIBLE',
  textId,
  visible: show.textVisibility[textId] !== true,
})

/** Shows or hides the title block (0); null when there is none. */
export function toggleHeading(show: ShowState): ShowCommand | null {
  return liveHeading(show) && toggle(show, HEADING_ID)
}

/** At least one text of the live scene, or its title block, is on screen. */
export function anyTextVisible(show: ShowState): boolean {
  return toggleableIds(show).some((id) => show.textVisibility[id] === true)
}

/** Shows or hides the n-th text (from 0) of the live scene; null when there is none. */
export function toggleTextAt(show: ShowState, index: number): ShowCommand | null {
  const text = liveTexts(show)[index]
  return text ? toggle(show, text.id) : null
}

/** "T": hides title and texts if any is on screen, else shows them all. */
export function toggleAllTexts(show: ShowState): ShowCommand[] {
  const visible = !anyTextVisible(show)
  return toggleableIds(show)
    .filter((id) => (show.textVisibility[id] === true) !== visible)
    .map((textId) => ({ type: 'SET_TEXT_VISIBLE', textId, visible }))
}

/** Sizes offered for the quick text, as the GM thinks of them. */
export const QUICK_TEXT_SIZES = [
  { key: 'small', px: 48 },
  { key: 'medium', px: 72 },
  { key: 'large', px: 112 },
] as const
