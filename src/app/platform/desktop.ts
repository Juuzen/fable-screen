import type { LeafScreenBridge } from '../../../electron/bridge'

export { FABULA_LICENSE_URL } from '../../../electron/license'
export type { DisplayInfo, LeafScreenBridge, UpdateStatus } from '../../../electron/bridge'

declare global {
  interface Window {
    /** Set by the desktop app's preload script; missing in the browser (PWA). */
    leafScreen?: LeafScreenBridge
  }
}

/** The desktop shell's bridge, or null when the app runs in a browser. */
export function desktopBridge(): LeafScreenBridge | null {
  return typeof window === 'undefined' ? null : (window.leafScreen ?? null)
}

export const isDesktop = (): boolean => desktopBridge() !== null
