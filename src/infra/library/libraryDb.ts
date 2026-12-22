import { Dexie, type Table } from 'dexie'

import {
  enemyLayoutKey,
  partyLayoutKey,
  upgradeScene,
  upgradeSceneAudio,
  upgradeShowDefaults,
  type Area,
  type AssetMeta,
  type Scene,
  type SceneSprite,
  type Unit,
} from '@/domain'
import { upgradeVideoEffect, type StudioEffect } from '@/effects'
import { LIBRARY_DB_NAME } from '@/shared/lib/storageKeys'

export { LIBRARY_DB_NAME }

/**
 * The bytes of an asset, kept apart from its metadata so lists never load them. Stored as an
 * ArrayBuffer rather than a Blob: every browser (and the test database) clones it reliably.
 */
export type AssetBlobRow = { id: string; data: ArrayBuffer; mime: string }

/** Library-wide settings, one row per key (e.g. 'sounds'). */
export type SettingRow = { key: string; value: unknown }

/**
 * Name of the area that receives the battle scenes made before areas existed (v4). The GM can
 * rename it; it is written once, in the app's default language.
 */
export const LEGACY_SCENES_AREA_NAME = 'Battaglie'

/**
 * Preparation libraries in IndexedDB: unit sheets (party and bestiary), scenes, and (since
 * v2) the GM's files, custom effects and sound settings, (since v4) the areas grouping the
 * scenes. Rows are validated with Zod
 * when read (see app/library), so a bad row never reaches the UI. The Display reads the same
 * database (same origin), so files never travel through the sync channel.
 */
export class LibraryDb extends Dexie {
  units!: Table<Unit, string>
  areas!: Table<Area, string>
  scenes!: Table<Scene, string>
  assets!: Table<AssetMeta, string>
  assetBlobs!: Table<AssetBlobRow, string>
  effects!: Table<StudioEffect, string>
  settings!: Table<SettingRow, string>

  constructor(name = LIBRARY_DB_NAME) {
    super(name)
    this.version(1).stores({
      units: 'id, kind, name',
      scenes: 'id, name',
    })
    this.version(2).stores({
      assets: 'id, role, kind, name',
      assetBlobs: 'id',
      effects: 'id, name',
      settings: 'key',
    })
    // v3: mirroring moves from the sheet to each sprite of a scene's layout.
    this.version(3).upgrade(async (tx) => {
      const flipped = new Map<string, 'party' | 'enemy'>()
      await tx
        .table('units')
        .toCollection()
        .modify((unit: Record<string, unknown>) => {
          if (unit.flipSprite === true)
            flipped.set(unit.id as string, unit.kind as 'party' | 'enemy')
          delete unit.flipSprite
        })
      await tx
        .table('scenes')
        .toCollection()
        .modify((scene: Record<string, unknown>) => {
          scene.layout = flippedLayout(scene, flipped)
        })
    })
    // v4: scenes are grouped in areas and become battle or narrative. The scenes made so far
    // are all battles: they go, by name, into one area.
    this.version(4)
      .stores({
        areas: 'id, order',
        scenes: 'id, areaId, [areaId+order], name',
      })
      .upgrade(async (tx) => {
        const scenes: Record<string, unknown>[] = await tx.table('scenes').toArray()
        if (scenes.length === 0) return
        const areaId = crypto.randomUUID()
        await tx.table('areas').add({
          id: areaId,
          name: LEGACY_SCENES_AREA_NAME,
          coverAssetId: null,
          order: 0,
          updatedAt: Date.now(),
        } satisfies Area)
        const byName = (a: Record<string, unknown>, b: Record<string, unknown>) =>
          String(a.name).localeCompare(String(b.name))
        await tx
          .table('scenes')
          .bulkPut(
            scenes
              .sort(byName)
              .map((scene, order) => ({ ...scene, kind: 'battle', areaId, order })),
          )
      })
    // v5: one fade for the picture and one for the music, in scenes and in the defaults.
    this.version(5).upgrade(async (tx) => {
      const scenes: unknown[] = await tx.table('scenes').toArray()
      await tx.table('scenes').bulkPut(scenes.map(upgradeScene))
      const defaults: SettingRow | undefined = await tx.table('settings').get('show')
      if (defaults) {
        await tx.table('settings').put({ ...defaults, value: upgradeShowDefaults(defaults.value) })
      }
    })
    // v6: scenes and encounters get several tracks and ambient sounds.
    this.version(6).upgrade(async (tx) => {
      const scenes: unknown[] = await tx.table('scenes').toArray()
      await tx.table('scenes').bulkPut(scenes.map(upgradeSceneAudio))
    })
    // v7: video effects become compositions of the Effect Studio.
    this.version(7).upgrade(async (tx) => {
      const effects: unknown[] = await tx.table('effects').toArray()
      await tx.table('effects').bulkPut(effects.map(upgradeVideoEffect))
    })
  }
}

type LegacyScene = { partyUnitIds?: unknown; enemies?: unknown; layout?: unknown }

/** The layout a pre-v3 scene gets: every sprite of a mirrored sheet stays mirrored. */
export function flippedLayout(
  scene: LegacyScene,
  flipped: ReadonlyMap<string, 'party' | 'enemy'>,
): Record<string, SceneSprite> {
  const layout: Record<string, SceneSprite> = {
    ...(scene.layout as Record<string, SceneSprite> | undefined),
  }
  const sprite: SceneSprite = { transform: null, depth: null, flip: true }
  const party = Array.isArray(scene.partyUnitIds) ? (scene.partyUnitIds as string[]) : []
  for (const unitId of party) {
    if (flipped.get(unitId) === 'party') layout[partyLayoutKey(unitId)] = sprite
  }
  const totals = new Map<string, number>()
  const enemies = Array.isArray(scene.enemies)
    ? (scene.enemies as { unitId: string; count: number }[])
    : []
  for (const { unitId, count } of enemies) totals.set(unitId, (totals.get(unitId) ?? 0) + count)
  for (const [unitId, count] of totals) {
    if (flipped.get(unitId) !== 'enemy') continue
    for (let copy = 1; copy <= count; copy++) layout[enemyLayoutKey(unitId, copy)] = sprite
  }
  return layout
}
