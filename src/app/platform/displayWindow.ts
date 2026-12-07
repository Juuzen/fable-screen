import { DISPLAY_WINDOW_NAME } from '@/shared/lib/storageKeys'

import { desktopBridge } from './desktop'

export { DISPLAY_WINDOW_NAME }

/**
 * Opens the player screen, or brings it to front if it is already open. The desktop app puts it
 * full screen on the chosen monitor; the browser opens a pop-up the GM moves by hand.
 * Resolves to false when the browser blocked the pop-up.
 */
export async function openPlayerScreen(): Promise<boolean> {
  const desktop = desktopBridge()
  if (desktop) {
    await desktop.openDisplay()
    return true
  }
  const url = new URL(window.location.href)
  url.hash = '#/display'
  const win = window.open(url.toString(), DISPLAY_WINDOW_NAME, 'popup,width=1280,height=720')
  win?.focus()
  return win !== null
}
