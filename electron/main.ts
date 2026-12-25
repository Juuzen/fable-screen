import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  protocol,
  screen,
  session,
  shell,
  type WebContents,
} from 'electron'

import {
  APP_ORIGIN,
  APP_SCHEME,
  CONTENT_SECURITY_POLICY,
  mimeTypeOf,
  resolveAppFile,
} from './appProtocol.js'
import type { DisplayInfo, IpcChannel, UpdateStatus } from './bridge.js'
import { createDesktopSettings } from './desktopSettings.js'
import { chooseDisplay, displayLabel } from './displayPlacement.js'
import { isLicenseUrl } from './license.js'
import { installUpdate, startAutoUpdates } from './updater.js'

/** Set by `npm run electron:dev`: pages come from the Vite dev server instead of the build. */
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL
const RENDERER_DIR = path.join(import.meta.dirname, '../dist')
const PRELOAD = path.join(import.meta.dirname, 'preload.cjs')
const BACKGROUND = '#14112b'

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      codeCache: true,
    },
  },
])

// One copy at a time: two Masters would fight over the same player screen and library.
if (!app.requestSingleInstanceLock()) app.quit()

const settings = createDesktopSettings(app.getPath('userData'))
let masterWindow: BrowserWindow | null = null
let displayWindow: BrowserWindow | null = null
let updateStatus: UpdateStatus = { state: 'idle' }

/** Address of a page of the web app: `route` is the hash route, e.g. "/display". */
function pageUrl(route: string): string {
  const base = DEV_SERVER_URL ?? `${APP_ORIGIN}/index.html`
  return `${base.replace(/#.*$/, '')}#${route}`
}

function isAppUrl(url: string): boolean {
  if (DEV_SERVER_URL) return url.startsWith(new URL(DEV_SERVER_URL).origin)
  return url.startsWith(`${APP_ORIGIN}/`)
}

function webPreferences(extra: Electron.WebPreferences = {}): Electron.WebPreferences {
  return {
    preload: PRELOAD,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    spellcheck: false,
    ...extra,
  }
}

// ── Windows ──────────────────────────────────────────────────────────────────

function createMasterWindow(): void {
  masterWindow = new BrowserWindow({
    title: 'Fable Screen',
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: BACKGROUND,
    webPreferences: webPreferences(),
  })
  masterWindow.once('ready-to-show', () => {
    masterWindow?.maximize()
    masterWindow?.show()
  })
  // Closing the Master ends the session: the player screen goes with it.
  masterWindow.on('closed', () => {
    masterWindow = null
    displayWindow?.close()
  })
  void masterWindow.loadURL(pageUrl('/'))
}

/** Puts the player screen on its monitor: full screen there, or a normal window without one. */
async function placeDisplayWindow(win: BrowserWindow): Promise<void> {
  const { displayId } = await settings.read()
  const target = chooseDisplay(screen.getAllDisplays(), screen.getPrimaryDisplay().id, displayId)
  if (win.isFullScreen()) win.setFullScreen(false)
  if (target) {
    win.setBounds(target.bounds)
    win.setFullScreen(true)
  } else {
    const { workArea } = screen.getPrimaryDisplay()
    win.setBounds({
      x: workArea.x + Math.round((workArea.width - 1280) / 2),
      y: workArea.y + Math.round((workArea.height - 720) / 2),
      width: 1280,
      height: 720,
    })
  }
}

async function openDisplayWindow(): Promise<void> {
  if (displayWindow) {
    await placeDisplayWindow(displayWindow)
    displayWindow.show()
    displayWindow.focus()
    return
  }
  const win = new BrowserWindow({
    title: 'Fable Screen — Display',
    width: 1280,
    height: 720,
    show: false,
    frame: false,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    // No click needed to start the music: the GM is on the other monitor.
    webPreferences: webPreferences({ autoplayPolicy: 'no-user-gesture-required' }),
  })
  displayWindow = win
  win.on('closed', () => {
    if (displayWindow === win) displayWindow = null
  })
  // F11 toggles full screen, Esc leaves it: handy when the display sits on the only monitor.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen())
      event.preventDefault()
    } else if (input.key === 'Escape' && win.isFullScreen()) {
      win.setFullScreen(false)
    }
  })
  await placeDisplayWindow(win)
  win.once('ready-to-show', () => win.show())
  await win.loadURL(pageUrl('/display'))
}

function listDisplays(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d, index) => ({
    id: d.id,
    label: displayLabel(d, index),
    width: d.size.width,
    height: d.size.height,
    primary: d.id === primaryId,
  }))
}

function reportUpdate(status: UpdateStatus): void {
  updateStatus = status
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('update:status', status)
}

// ── IPC ──────────────────────────────────────────────────────────────────────

/** Only the app's own pages may use the bridge. */
function handle(channel: IpcChannel, listener: (...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (event, ...args) => {
    const url = event.senderFrame?.url ?? ''
    if (!isAppUrl(url)) throw new Error(`Refused IPC from ${url}`)
    return listener(...args)
  })
}

function registerIpc(): void {
  handle('app:version', () => app.getVersion())
  handle('displays:list', () => listDisplays())
  handle('displays:get-preference', async () => (await settings.read()).displayId)
  handle('displays:set-preference', async (displayId) => {
    await settings.update({ displayId: typeof displayId === 'number' ? displayId : null })
    if (displayWindow) await placeDisplayWindow(displayWindow)
  })
  handle('display:open', () => openDisplayWindow())
  handle('display:close', () => displayWindow?.close())
  handle('update:get-status', () => updateStatus)
  handle('update:install', () => installUpdate())
  handle('file:save-fable', (name, data) => saveFableFile(name, data))
}

/** Saves an exported .fable file where the GM chooses; false when they cancel. */
async function saveFableFile(name: unknown, data: unknown): Promise<boolean> {
  if (typeof name !== 'string' || !(data instanceof Uint8Array)) throw new Error('Bad file')
  const options: Electron.SaveDialogOptions = {
    defaultPath: path.join(app.getPath('documents'), path.basename(name)),
    filters: [{ name: 'Fable Screen', extensions: ['fable'] }],
  }
  const { canceled, filePath } = masterWindow
    ? await dialog.showSaveDialog(masterWindow, options)
    : await dialog.showSaveDialog(options)
  if (canceled || !filePath) return false
  await writeFile(filePath, data)
  return true
}

// ── Security ─────────────────────────────────────────────────────────────────

/**
 * Pages never open new windows nor navigate away from the app. The link to the license is the
 * one exception: it opens in the system's browser.
 */
function lockDown(contents: WebContents): void {
  contents.setWindowOpenHandler(({ url }) => {
    if (isLicenseUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault()
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
}

function serveApp(): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const file = resolveAppFile(RENDERER_DIR, request.url)
    if (!file) return new Response('Not found', { status: 404 })
    try {
      const body = await readFile(file)
      return new Response(body, {
        headers: {
          'content-type': mimeTypeOf(file),
          'content-security-policy': CONTENT_SECURITY_POLICY,
        },
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

// ── Lifecycle ────────────────────────────────────────────────────────────────

app.on('second-instance', () => {
  if (!masterWindow) return
  if (masterWindow.isMinimized()) masterWindow.restore()
  masterWindow.focus()
})

app.on('web-contents-created', (_event, contents) => lockDown(contents))

app.on('window-all-closed', () => app.quit())

void app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('io.github.juuzen.fablescreen')
  if (!DEV_SERVER_URL) Menu.setApplicationMenu(null)
  // Nothing in the app needs the camera, the microphone, notifications or the like.
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(permission === 'fullscreen'),
  )
  serveApp()
  registerIpc()
  createMasterWindow()
  startAutoUpdates(reportUpdate)

  // A monitor unplugged mid-session: bring the player screen back where it can be seen.
  screen.on('display-removed', () => {
    if (displayWindow) void placeDisplayWindow(displayWindow)
  })
})
