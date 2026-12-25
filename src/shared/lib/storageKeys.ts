/**
 * Every name the app persists or shares between its windows, in one place. All of them start
 * with the app's prefix, so the browser's storage stays readable and nothing clashes with other
 * apps on the same origin.
 */
export const APP_STORAGE_PREFIX = 'leaf-screen'

export const STORAGE_KEYS = {
  /** localStorage: the battle on the field (zustand persist). */
  battle: `${APP_STORAGE_PREFIX}.battle`,
  /** localStorage: what is on air, scene, texts and blackout (zustand persist). */
  show: `${APP_STORAGE_PREFIX}.show`,
  /** localStorage: UI language, shared by Master and Display. */
  language: `${APP_STORAGE_PREFIX}.lang`,
  /** localStorage: how the app looks, shared by Master and Display. */
  theme: `${APP_STORAGE_PREFIX}.theme`,
  /** localStorage: position and size of the floating preview. */
  previewWindow: `${APP_STORAGE_PREFIX}.preview-window`,
} as const

/** IndexedDB database of the preparation library (sheets, scenes, files). */
export const LIBRARY_DB_NAME = `${APP_STORAGE_PREFIX}-library`

/** BroadcastChannel between Master and Display. */
export const SYNC_CHANNEL_NAME = `${APP_STORAGE_PREFIX}.sync`

/** window.open target of the Display, so a second click focuses the same window. */
export const DISPLAY_WINDOW_NAME = `${APP_STORAGE_PREFIX}-display`
