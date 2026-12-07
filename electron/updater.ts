import { app } from 'electron'
import updaterPackage from 'electron-updater'

import type { UpdateStatus } from './bridge.js'

const { autoUpdater } = updaterPackage

/** How often a long session looks for a new release. */
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000

/**
 * Whether this copy can update itself: the installed Windows app and the Linux AppImage can;
 * the portable .exe and a development run cannot.
 */
export function canAutoUpdate(): boolean {
  if (!app.isPackaged) return false
  if (process.platform === 'win32') return !process.env.PORTABLE_EXECUTABLE_DIR
  if (process.platform === 'linux') return Boolean(process.env.APPIMAGE)
  return false
}

/**
 * Downloads new releases from GitHub in the background and reports each step; the update is
 * installed when the GM restarts from the Master (or at the next quit).
 */
export function startAutoUpdates(report: (status: UpdateStatus) => void): void {
  if (!canAutoUpdate()) return

  // Our own short warning below is enough: the default logger prints every stack trace.
  autoUpdater.logger = null
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => report({ state: 'checking' }))
  autoUpdater.on('update-not-available', () => report({ state: 'idle' }))
  let version = ''
  autoUpdater.on('update-available', (info) => {
    version = info.version
    report({ state: 'available', version })
  })
  autoUpdater.on('download-progress', (progress) =>
    report({ state: 'downloading', version, percent: Math.round(progress.percent) }),
  )
  autoUpdater.on('update-downloaded', (info) => report({ state: 'ready', version: info.version }))
  autoUpdater.on('error', (error: Error) => report({ state: 'error', message: error.message }))

  const check = () => {
    autoUpdater.checkForUpdates().catch((error: unknown) => {
      // Offline at the table is normal: say it once, never interrupt the session.
      console.warn('Update check failed', error)
    })
  }
  check()
  setInterval(check, CHECK_INTERVAL_MS)
}

export function installUpdate(): void {
  autoUpdater.quitAndInstall()
}
