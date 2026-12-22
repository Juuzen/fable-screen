import {
  assetsIn,
  mapAreaAssets,
  mapSceneAssets,
  mapShowDefaultsAssets,
  mapSoundAssets,
  mapUnitAssets,
} from '@/domain'
import { mapEffectAssets } from '@/effects'
import { library as defaultLibrary, type Library } from '@/app/library/library'

import {
  FABLE_EXTENSION,
  FABLE_FORMAT,
  FABLE_VERSION,
  packFable,
  type FableManifest,
} from './fableFile'
import { sceneUnits, unitEffects } from './references'

/** Some areas (with their scenes and all they use), or the whole library. */
export type ExportScope = { kind: 'areas'; areaIds: readonly string[] } | { kind: 'backup' }

export type ExportedFile = { bytes: Uint8Array; fileName: string; manifest: FableManifest }

type Deps = { library?: Library; now?: () => number }

/** A file name anyone can type: no accents, spaces or symbols. */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'area'
}

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/**
 * Packs part or all of the library into a .fable file. An area brings its scenes, the sheets
 * its battles use, the custom effects of their abilities and every file any of them shows or
 * plays; a backup brings everything, with the sound settings and the scene timings.
 */
export async function exportLibrary(
  scope: ExportScope,
  { library = defaultLibrary, now = Date.now }: Deps = {},
): Promise<ExportedFile> {
  const [allAreas, allScenes, party, enemies, allEffects, allAssets] = await Promise.all([
    library.listAreas(),
    library.listScenes(),
    library.listUnits('party'),
    library.listUnits('enemy'),
    library.listEffects(),
    library.listAssets(),
  ])
  const allUnits = [...party, ...enemies]
  const backup = scope.kind === 'backup'
  const wantedAreas = backup ? null : new Set(scope.areaIds)

  const areas = wantedAreas ? allAreas.filter((a) => wantedAreas.has(a.id)) : allAreas
  const areaIds = new Set(areas.map((a) => a.id))
  const scenes = backup
    ? allScenes
    : allScenes.filter((s) => s.areaId !== null && areaIds.has(s.areaId))

  const unitIds = new Set(scenes.flatMap(sceneUnits))
  const units = backup ? allUnits : allUnits.filter((u) => unitIds.has(u.id))
  const effectIds = new Set(units.flatMap(unitEffects))
  const effects = backup ? allEffects : allEffects.filter((e) => effectIds.has(e.id))

  const settings = backup
    ? { sounds: await library.getSoundSettings(), show: await library.getShowDefaults() }
    : null
  const used = new Set([
    ...areas.flatMap((a) => assetsIn(mapAreaAssets, a)),
    ...scenes.flatMap((s) => assetsIn(mapSceneAssets, s)),
    ...units.flatMap((u) => assetsIn(mapUnitAssets, u)),
    ...effects.flatMap((e) => assetsIn(mapEffectAssets, e)),
    ...(settings ? assetsIn(mapSoundAssets, settings.sounds) : []),
    ...(settings ? assetsIn(mapShowDefaultsAssets, settings.show) : []),
  ])
  const assets = backup ? allAssets : allAssets.filter((a) => used.has(a.id))

  const files = new Map<string, Uint8Array>()
  for (const asset of assets) {
    const row = await library.db.assetBlobs.get(asset.id)
    if (row) files.set(asset.id, new Uint8Array(row.data))
  }

  const exportedAt = now()
  const manifest: FableManifest = {
    format: FABLE_FORMAT,
    version: FABLE_VERSION,
    scope: scope.kind,
    exportedAt,
    areas,
    scenes,
    units,
    effects,
    // A file whose bytes are gone (never expected) is left out rather than half-exported.
    assets: assets.filter((a) => files.has(a.id)),
    settings,
  }
  const fileName = backup
    ? `fable-screen-backup-${day(exportedAt)}${FABLE_EXTENSION}`
    : `${areas.length === 1 && areas[0] ? slugify(areas[0].name) : `fable-screen-aree-${day(exportedAt)}`}${FABLE_EXTENSION}`
  return { bytes: packFable(manifest, files), fileName, manifest }
}
