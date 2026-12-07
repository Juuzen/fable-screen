/** The part of Electron's `Display` the placement needs, so the logic is testable without it. */
export type ScreenDisplay = {
  id: number
  label?: string
  bounds: { x: number; y: number; width: number; height: number }
}

/**
 * Where the player screen goes: the monitor the GM chose, if it is still connected; otherwise
 * the first monitor that is not the primary one (where the Master usually sits). Null when there
 * is only one monitor: the player screen then opens as a normal window.
 */
export function chooseDisplay<D extends ScreenDisplay>(
  displays: readonly D[],
  primaryId: number,
  preferredId: number | null,
): D | null {
  if (preferredId !== null) {
    const preferred = displays.find((d) => d.id === preferredId)
    if (preferred) return preferred
  }
  return displays.find((d) => d.id !== primaryId) ?? null
}

/** A readable name for a monitor in the picker. */
export function displayLabel(display: ScreenDisplay, index: number): string {
  const name = display.label?.trim()
  return name ? name : `Monitor ${index + 1}`
}
