import type { FableScreenBridge } from '../../../electron/bridge'

export { FABULA_LICENSE_URL } from '../../../electron/license'
export type { DisplayInfo, FableScreenBridge, UpdateStatus } from '../../../electron/bridge'

declare global {
  interface Window {
    /** Set by the desktop app's preload script; missing in the browser (PWA). */
    fableScreen?: FableScreenBridge
  }
}

/** The desktop shell's bridge, or null when the app runs in a browser. */
export function desktopBridge(): FableScreenBridge | null {
  return typeof window === 'undefined' ? null : (window.fableScreen ?? null)
}

export const isDesktop = (): boolean => desktopBridge() !== null
