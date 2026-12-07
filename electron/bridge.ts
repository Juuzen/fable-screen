/**
 * Contract between the desktop shell and the web app: what the preload script exposes as
 * `window.fableScreen`. Types only, so the main process, the (sandboxed, self-contained)
 * preload and the renderer can all import it without sharing any runtime code.
 */

/** A monitor, as the GM picks it for the player screen. */
export type DisplayInfo = {
  id: number
  /** The OS name of the monitor when it has one, e.g. "DELL U2720Q". */
  label: string
  width: number
  height: number
  primary: boolean
}

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string }

export type FableScreenBridge = {
  isDesktop: true
  /** Version of the installed app (package.json). */
  getVersion: () => Promise<string>
  /** Monitors connected right now. */
  listDisplays: () => Promise<DisplayInfo[]>
  /** The monitor chosen for the player screen; null = automatic (the first secondary one). */
  getDisplayPreference: () => Promise<number | null>
  setDisplayPreference: (displayId: number | null) => Promise<void>
  /**
   * Opens the player screen, or brings it back to front: full screen on the chosen monitor,
   * in a normal window when there is no second monitor.
   */
  openDisplay: () => Promise<void>
  closeDisplay: () => Promise<void>
  /** Follows the automatic updates; returns the unsubscribe function. */
  onUpdateStatus: (listener: (status: UpdateStatus) => void) => () => void
  /** Current update status, for a page that subscribes late. */
  getUpdateStatus: () => Promise<UpdateStatus>
  /** Restarts the app to install a downloaded update. */
  installUpdate: () => Promise<void>
  /**
   * Asks where to save an exported .fable file (native dialog) and writes it there.
   * Resolves false when the GM cancels.
   */
  saveFableFile: (suggestedName: string, data: Uint8Array) => Promise<boolean>
}

/** IPC channels between preload and main. */
export type IpcChannel =
  | 'app:version'
  | 'displays:list'
  | 'displays:get-preference'
  | 'displays:set-preference'
  | 'display:open'
  | 'display:close'
  | 'update:status'
  | 'update:get-status'
  | 'update:install'
  | 'file:save-fable'
