import { Dexie } from 'dexie'

import {
  LEGACY_LIBRARY_DB_NAME,
  LEGACY_STORAGE_KEYS,
  LIBRARY_DB_NAME,
  STORAGE_KEYS,
} from '@/shared/lib/storageKeys'

import { LibraryDb } from '../library/libraryDb'

/**
 * Moves what the app saved under its old names ("fu-battle", before phase 9) to the new ones.
 * Safe to run on every start: once the old data is gone there is nothing left to do.
 */

/**
 * localStorage entries: each old key is copied to its new name, unless the new one already
 * holds something (newer data wins), then removed. Synchronous, so it must run before any
 * store reads localStorage (see `main.tsx`).
 */
export function migrateLegacyLocalStorage(storage: Storage = localStorage): void {
  for (const name of Object.keys(LEGACY_STORAGE_KEYS) as (keyof typeof LEGACY_STORAGE_KEYS)[]) {
    const legacyKey = LEGACY_STORAGE_KEYS[name]
    const value = storage.getItem(legacyKey)
    if (value === null) continue
    if (storage.getItem(STORAGE_KEYS[name]) === null) storage.setItem(STORAGE_KEYS[name], value)
    storage.removeItem(legacyKey)
  }
}

/** Rows copied at a time. File bytes can be large videos, so they move a few at a time. */
const CHUNK_ROWS = 200
const CHUNK_BLOB_ROWS = 4

/**
 * The IndexedDB library: when the old database exists, every row is copied into the new one,
 * then the old database is deleted. The old database is opened through `LibraryDb` itself, so
 * an outdated one goes through the usual schema upgrades first. Rows move in chunks (never the
 * whole library in memory) and are written with `bulkPut`: if a previous attempt stopped
 * halfway, running again completes it instead of failing. Returns whether anything was moved.
 */
export async function migrateLegacyLibrary({
  from = LEGACY_LIBRARY_DB_NAME,
  to = LIBRARY_DB_NAME,
}: { from?: string; to?: string } = {}): Promise<boolean> {
  if (!(await Dexie.exists(from))) return false

  const legacy = new LibraryDb(from)
  const target = new LibraryDb(to)
  try {
    await legacy.open()
    await target.open()
    for (const table of legacy.tables) {
      const chunk = table.name === 'assetBlobs' ? CHUNK_BLOB_ROWS : CHUNK_ROWS
      for (let offset = 0; ; offset += chunk) {
        const rows = await table.offset(offset).limit(chunk).toArray()
        if (rows.length > 0) await target.table(table.name).bulkPut(rows)
        if (rows.length < chunk) break
      }
    }
  } finally {
    legacy.close()
    target.close()
  }
  // Not awaited: a tab of the old version holding the database open would block the deletion,
  // and the app must not wait for it. If it never completes, the next start copies again.
  Dexie.delete(from).catch((error: unknown) => {
    console.warn('Could not delete the old library', error)
  })
  return true
}

/**
 * Runs the library migration once even when both windows start together: a Web Lock makes the
 * second window wait for the first one (where Web Locks exist; tests run without them).
 */
export async function migrateLegacyData(): Promise<void> {
  const run = async () => {
    try {
      await migrateLegacyLibrary()
    } catch (error: unknown) {
      // The old database stays where it is: the next start tries again.
      console.error('Could not move the library to its new name', error)
    }
  }
  if (typeof navigator !== 'undefined' && navigator.locks) {
    await navigator.locks.request(`${LIBRARY_DB_NAME}.migration`, run)
  } else {
    await run()
  }
}
