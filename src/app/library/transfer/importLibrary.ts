import { library as defaultLibrary, type Library } from '@/app/library/library'
import {
  mapAreaAssets,
  mapShowDefaultsAssets,
  mapSoundAssets,
  ShowDefaultsSchema,
  SoundSettingsSchema,
  type Area,
  type AssetMeta,
  type Scene,
  type Unit,
} from '@/domain'
import { mapEffectAssets, type StudioEffect } from '@/effects'
import { setTheme } from '@/shared/theme/themeStore'

import type { LeafContents } from './leafFile'
import { assetIn, remapScene, remapUnit, type IdMaps } from './references'

/** What a file would bring, shown before the GM confirms. */
export type ImportPreview = {
  scope: LeafContents['manifest']['scope']
  areas: string[]
  scenes: number
  units: number
  effects: number
  assets: number
  bytes: number
  hasSettings: boolean
}

export function previewImport({ manifest }: LeafContents): ImportPreview {
  return {
    scope: manifest.scope,
    areas: [...manifest.areas].sort((a, b) => a.order - b.order).map((a) => a.name),
    scenes: manifest.scenes.length,
    units: manifest.units.length,
    effects: manifest.effects.length,
    assets: manifest.assets.length,
    bytes: manifest.assets.reduce((n, a) => n + a.size, 0),
    hasSettings: manifest.settings !== null,
  }
}

/** What was added, and what was already in the library (same file, same sheet). */
export type ImportResult = {
  areaIds: string[]
  scenes: number
  units: { added: number; reused: number }
  effects: { added: number; reused: number }
  assets: { added: number; reused: number }
  settings: boolean
}

type Deps = { library?: Library; now?: () => number; newId?: () => string }

async function sha256(data: Uint8Array | ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data as BufferSource)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** The same record, whatever its id and its last edit. */
const sameContent = (value: { id: string; updatedAt: number }) =>
  JSON.stringify({ ...value, id: '', updatedAt: 0 })

/**
 * Adds a .leaf file to the library. Everything gets a new id, so nothing in the library is
 * ever overwritten; a file already in the library (same bytes) is not stored twice, nor is a
 * sheet or a custom effect identical to one already there. The imported areas go after the
 * existing ones. A backup's sound settings, timings and look replace these only with
 * `settings`.
 */
export async function importLeaf(
  { manifest, files }: LeafContents,
  { settings: withSettings = false }: { settings?: boolean } = {},
  { library = defaultLibrary, now = Date.now, newId = () => crypto.randomUUID() }: Deps = {},
): Promise<ImportResult> {
  const { db } = library
  const time = now()

  // Files: by content. Only library files of the same size can match, so few are hashed.
  const sizes = new Set(manifest.assets.map((a) => a.size))
  const byHash = new Map<string, string>()
  for (const existing of await library.listAssets()) {
    if (!sizes.has(existing.size)) continue
    const row = await db.assetBlobs.get(existing.id)
    if (row) byHash.set(await sha256(row.data), existing.id)
  }
  const assetIds = new Map<string, string>()
  const newAssets: { meta: AssetMeta; data: ArrayBuffer }[] = []
  let reusedAssets = 0
  for (const asset of manifest.assets) {
    const data = files.get(asset.id)
    if (!data) continue
    const hash = await sha256(data)
    const known = byHash.get(hash)
    if (known) {
      assetIds.set(asset.id, known)
      reusedAssets++
      continue
    }
    const id = newId()
    byHash.set(hash, id)
    assetIds.set(asset.id, id)
    newAssets.push({ meta: { ...asset, id, createdAt: time }, data: data.slice().buffer })
  }

  const ids: IdMaps = {
    assets: assetIds,
    effects: new Map(),
    units: new Map(),
    areas: new Map(),
    scenes: new Map(),
  }
  const effectIds = ids.effects as Map<string, string>
  const unitIds = ids.units as Map<string, string>
  const areaIds = ids.areas as Map<string, string>

  // Custom effects, then the sheets whose abilities use them.
  const knownEffects = new Map(
    (await library.listEffects()).map((e) => [sameContent(e), e.id] as const),
  )
  const newEffects: StudioEffect[] = []
  for (const effect of manifest.effects) {
    const next = { ...mapEffectAssets(effect, assetIn(ids)), id: newId() }
    const known = knownEffects.get(sameContent(next))
    if (known) effectIds.set(effect.id, known)
    else {
      effectIds.set(effect.id, next.id)
      knownEffects.set(sameContent(next), next.id)
      newEffects.push({ ...next, updatedAt: time })
    }
  }

  const existingUnits = [
    ...(await library.listUnits('party')),
    ...(await library.listUnits('enemy')),
  ]
  const knownUnits = new Map(existingUnits.map((u) => [sameContent(u), u.id] as const))
  const newUnits: Unit[] = []
  for (const unit of manifest.units) {
    const next = remapUnit(unit, newId(), ids)
    const known = knownUnits.get(sameContent(next))
    if (known) unitIds.set(unit.id, known)
    else {
      unitIds.set(unit.id, next.id)
      knownUnits.set(sameContent(next), next.id)
      newUnits.push({ ...next, updatedAt: time })
    }
  }

  // Areas after the existing ones, in the file's order; scenes keep theirs.
  const existingAreas = await library.listAreas()
  const firstOrder = existingAreas.reduce((max, a) => Math.max(max, a.order + 1), 0)
  const newAreas: Area[] = [...manifest.areas]
    .sort((a, b) => a.order - b.order)
    .map((area, i) => {
      const id = newId()
      areaIds.set(area.id, id)
      return { ...mapAreaAssets(area, assetIn(ids)), id, order: firstOrder + i, updatedAt: time }
    })
  const newScenes: Scene[] = manifest.scenes.map((scene) => ({
    ...remapScene(scene, newId(), ids),
    updatedAt: time,
  }))

  const applySettings = withSettings && manifest.settings !== null
  await db.transaction(
    'rw',
    [db.assets, db.assetBlobs, db.effects, db.units, db.areas, db.scenes, db.settings],
    async () => {
      await db.assetBlobs.bulkPut(
        newAssets.map(({ meta, data }) => ({ id: meta.id, data, mime: meta.mime })),
      )
      await db.assets.bulkPut(newAssets.map(({ meta }) => meta))
      await db.effects.bulkPut(newEffects)
      await db.units.bulkPut(newUnits)
      await db.areas.bulkPut(newAreas)
      await db.scenes.bulkPut(newScenes)
      if (applySettings && manifest.settings) {
        await db.settings.put({
          key: 'sounds',
          value: SoundSettingsSchema.parse(mapSoundAssets(manifest.settings.sounds, assetIn(ids))),
        })
        await db.settings.put({
          key: 'show',
          value: ShowDefaultsSchema.parse(
            mapShowDefaultsAssets(manifest.settings.show, assetIn(ids)),
          ),
        })
      }
    },
  )

  if (applySettings && manifest.settings?.theme) setTheme(manifest.settings.theme)

  return {
    areaIds: newAreas.map((a) => a.id),
    scenes: newScenes.length,
    units: { added: newUnits.length, reused: manifest.units.length - newUnits.length },
    effects: { added: newEffects.length, reused: effectIds.size - newEffects.length },
    assets: { added: newAssets.length, reused: reusedAssets },
    settings: applySettings,
  }
}
