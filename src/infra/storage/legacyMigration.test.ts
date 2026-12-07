import { waitFor } from '@testing-library/react'
import { Dexie } from 'dexie'
import { describe, expect, it } from 'vitest'

import { createUnit } from '@/domain'
import { LEGACY_STORAGE_KEYS, STORAGE_KEYS } from '@/shared/lib/storageKeys'

import { LibraryDb } from '../library/libraryDb'
import { migrateLegacyLibrary, migrateLegacyLocalStorage } from './legacyMigration'

/** A plain in-memory Storage, so the test never touches the shared jsdom localStorage. */
function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    get length() {
      return data.size
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
  }
}

describe('legacy localStorage keys', () => {
  it('moves every old key to its new name and removes the old one', () => {
    const storage = memoryStorage({
      [LEGACY_STORAGE_KEYS.battle]: '{"state":{},"version":8}',
      [LEGACY_STORAGE_KEYS.language]: 'en',
      [LEGACY_STORAGE_KEYS.previewWindow]: '{"state":{"open":false}}',
    })

    migrateLegacyLocalStorage(storage)

    expect(storage.getItem(STORAGE_KEYS.battle)).toBe('{"state":{},"version":8}')
    expect(storage.getItem(STORAGE_KEYS.language)).toBe('en')
    expect(storage.getItem(STORAGE_KEYS.previewWindow)).toBe('{"state":{"open":false}}')
    for (const key of Object.values(LEGACY_STORAGE_KEYS)) expect(storage.getItem(key)).toBeNull()
  })

  it('keeps what is already saved under the new name', () => {
    const storage = memoryStorage({
      [LEGACY_STORAGE_KEYS.language]: 'en',
      [STORAGE_KEYS.language]: 'it',
    })

    migrateLegacyLocalStorage(storage)

    expect(storage.getItem(STORAGE_KEYS.language)).toBe('it')
    expect(storage.getItem(LEGACY_STORAGE_KEYS.language)).toBeNull()
  })

  it('does nothing when there is nothing old', () => {
    const storage = memoryStorage({ [STORAGE_KEYS.language]: 'it' })
    migrateLegacyLocalStorage(storage)
    migrateLegacyLocalStorage(storage)
    expect(storage.length).toBe(1)
  })
})

let dbCount = 0
const names = () => {
  const n = ++dbCount
  return { from: `test-legacy-old-${n}`, to: `test-legacy-new-${n}` }
}

describe('legacy library database', () => {
  it('copies every table into the new database, then deletes the old one', async () => {
    const { from, to } = names()
    const old = new LibraryDb(from)
    await old.units.put(createUnit({ id: 'lyra', kind: 'party', name: 'Lyra', maxHp: 40 }))
    await old.assetBlobs.put({ id: 'a1', data: new ArrayBuffer(4), mime: 'image/png' })
    await old.settings.put({ key: 'sounds', value: { any: 1 } })
    old.close()

    expect(await migrateLegacyLibrary({ from, to })).toBe(true)

    const moved = new LibraryDb(to)
    expect(await moved.units.get('lyra')).toMatchObject({ name: 'Lyra' })
    expect((await moved.assetBlobs.get('a1'))?.data.byteLength).toBe(4)
    expect(await moved.settings.get('sounds')).toEqual({ key: 'sounds', value: { any: 1 } })
    await waitFor(async () => expect(await Dexie.exists(from)).toBe(false))
    await moved.delete()
  })

  it('does nothing without an old database', async () => {
    const { from, to } = names()
    expect(await migrateLegacyLibrary({ from, to })).toBe(false)
    expect(await Dexie.exists(to)).toBe(false)
  })

  it('keeps rows already in the new database', async () => {
    const { from, to } = names()
    const old = new LibraryDb(from)
    await old.units.put(createUnit({ id: 'lyra', kind: 'party', name: 'Lyra', maxHp: 40 }))
    old.close()
    const current = new LibraryDb(to)
    await current.units.put(createUnit({ id: 'gob', kind: 'enemy', name: 'Goblin', maxHp: 20 }))
    current.close()

    await migrateLegacyLibrary({ from, to })

    const moved = new LibraryDb(to)
    expect((await moved.units.toArray()).map((u) => u.id).sort()).toEqual(['gob', 'lyra'])
    await moved.delete()
  })

  it('upgrades an outdated old database on the way', async () => {
    const { from, to } = names()
    const v2 = new Dexie(from)
    v2.version(2).stores({
      units: 'id, kind, name',
      scenes: 'id, name',
      assets: 'id, role, kind, name',
      assetBlobs: 'id',
      effects: 'id, name',
      settings: 'key',
    })
    await v2.table('units').put({
      ...createUnit({ id: 'lyra', kind: 'party', name: 'Lyra', maxHp: 40 }),
      flipSprite: true,
    })
    v2.close()

    await migrateLegacyLibrary({ from, to })

    const moved = new LibraryDb(to)
    expect(await moved.units.get('lyra')).not.toHaveProperty('flipSprite')
    await moved.delete()
  })
})
