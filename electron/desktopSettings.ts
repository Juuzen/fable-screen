import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

/** Preferences of the desktop shell itself, kept next to the app's data (userData). */
export type DesktopSettings = {
  /** Monitor of the player screen; null = automatic. */
  displayId: number | null
}

export const DEFAULT_DESKTOP_SETTINGS: DesktopSettings = { displayId: null }

function parse(raw: unknown): DesktopSettings {
  const value = raw as Partial<DesktopSettings> | null
  const displayId = value?.displayId
  return {
    displayId: typeof displayId === 'number' && Number.isInteger(displayId) ? displayId : null,
  }
}

/**
 * A tiny JSON store. A missing or damaged file means defaults; writes go through a temporary
 * file and a rename, so a crash never leaves half a file behind.
 */
export function createDesktopSettings(dir: string) {
  const file = path.join(dir, 'desktop-settings.json')
  let cache: DesktopSettings | null = null

  return {
    async read(): Promise<DesktopSettings> {
      if (cache) return cache
      try {
        cache = parse(JSON.parse(await readFile(file, 'utf8')))
      } catch {
        cache = { ...DEFAULT_DESKTOP_SETTINGS }
      }
      return cache
    },
    async update(patch: Partial<DesktopSettings>): Promise<DesktopSettings> {
      const next = parse({ ...(await this.read()), ...patch })
      await mkdir(dir, { recursive: true })
      const temp = `${file}.tmp`
      await writeFile(temp, JSON.stringify(next, null, 2), 'utf8')
      await rename(temp, file)
      cache = next
      return next
    },
  }
}

export type DesktopSettingsStore = ReturnType<typeof createDesktopSettings>
