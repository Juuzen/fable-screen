import {
  AssetMetaSchema,
  DEFAULT_TRACK_INFO,
  classifyFile,
  fitsRole,
  TrackInfoSchema,
  assetsIn,
  mapAreaAssets,
  mapSceneAssets,
  mapShowDefaultsAssets,
  mapSoundAssets,
  mapUnitAssets,
  type AssetId,
  type AssetMeta,
  type AssetRole,
  type SceneAudio,
  type TrackInfo,
  type TrackSource,
} from '@/domain'
import { mapEffectAssets, StudioEffectSchema } from '@/effects'
import type { LibraryDb } from '@/infra/library/libraryDb'

import type { SettingsLibrary } from './settings'
import { validRows, validScenes } from './rows'

/** A file the GM is adding, with what the browser could read of it (see probeMedia). */
export type NewAsset = {
  name: string
  blob: Blob
  role: AssetRole
  /** Original file name, with its extension: how fonts are recognised. */
  fileName?: string
  width?: number | null
  height?: number | null
  durationMs?: number | null
  /** On the music shelf: what it is offered as. Music when left out. */
  track?: Partial<TrackInfo>
}

/** unsupported: not an image, video, audio or font file. wrongShelf: e.g. a song as a sprite. */
export type AssetRejection = 'unsupported' | 'wrongShelf'

export class AssetRejectedError extends Error {
  readonly reason: AssetRejection
  constructor(reason: AssetRejection) {
    super(`Asset rejected: ${reason}`)
    this.reason = reason
  }
}

/** The GM's files, and every reference to them. */
export function createAssetLibrary(
  db: LibraryDb,
  now: () => number,
  settings: Pick<
    SettingsLibrary,
    'getSoundSettings' | 'saveSoundSettings' | 'getShowDefaults' | 'saveShowDefaults'
  >,
) {
  return {
    /** Stores a file on a shelf. The kind comes from its MIME type and must suit the shelf. */
    async addAsset(input: NewAsset): Promise<AssetMeta> {
      const file = classifyFile(input.blob.type, input.fileName)
      if (!file) throw new AssetRejectedError('unsupported')
      const { kind, mime } = file
      if (!fitsRole(kind, input.role)) throw new AssetRejectedError('wrongShelf')
      const meta = AssetMetaSchema.parse({
        id: crypto.randomUUID(),
        name: input.name.trim().slice(0, 120) || '—',
        kind,
        role: input.role,
        mime,
        size: input.blob.size,
        width: input.width ?? null,
        height: input.height ?? null,
        durationMs: input.durationMs ?? null,
        createdAt: now(),
        track: { ...DEFAULT_TRACK_INFO, ...input.track },
      })
      const data = await input.blob.arrayBuffer()
      await db.transaction('rw', db.assets, db.assetBlobs, async () => {
        await db.assetBlobs.put({ id: meta.id, data, mime: meta.mime })
        await db.assets.put(meta)
      })
      return meta
    },

    /** Newest first: what was just uploaded is on top. */
    async listAssets(role?: AssetRole): Promise<AssetMeta[]> {
      const rows = role
        ? await db.assets.where('role').equals(role).toArray()
        : await db.assets.toArray()
      return validRows(rows, AssetMetaSchema, 'asset').sort((a, b) => b.createdAt - a.createdAt)
    },

    async getAsset(id: AssetId): Promise<AssetMeta | undefined> {
      const row = await db.assets.get(id)
      return row ? validRows([row], AssetMetaSchema, 'asset')[0] : undefined
    },

    /** What an AudioPlan needs to know about the files of a scene's sound. */
    async audioSources(audio: SceneAudio): Promise<Map<AssetId, TrackSource>> {
      const ids = [...audio.music, ...audio.ambient].map((link) => link.assetId)
      const rows = await db.assets.bulkGet([...new Set(ids)])
      const found = validRows(rows.filter(Boolean), AssetMetaSchema, 'asset')
      return new Map(found.map((a) => [a.id, a]))
    },

    async getAssetBlob(id: AssetId): Promise<Blob | undefined> {
      const row = await db.assetBlobs.get(id)
      return row ? new Blob([row.data], { type: row.mime }) : undefined
    },

    /** What a track is used for and how it plays, wherever nothing else is said. */
    async updateTrack(id: AssetId, changes: Partial<TrackInfo>): Promise<void> {
      const asset = await this.getAsset(id)
      if (!asset) return
      const track = TrackInfoSchema.parse({ ...asset.track, ...changes })
      await db.assets.update(id, { track })
    },

    async renameAsset(id: AssetId, name: string): Promise<void> {
      const trimmed = name.trim().slice(0, 120)
      if (trimmed) await db.assets.update(id, { name: trimmed })
    },

    /**
     * How many references to a file the sheets, areas, scenes, effects and sound slots hold
     * (to warn before deleting).
     */
    async assetUsage(id: AssetId): Promise<number> {
      const [units, areas, scenes, customEffects, sounds, show] = await Promise.all([
        db.units.toArray(),
        db.areas.toArray(),
        db.scenes.toArray(),
        db.effects.toArray(),
        settings.getSoundSettings(),
        settings.getShowDefaults(),
      ])
      return [
        ...units.flatMap((u) => assetsIn(mapUnitAssets, u)),
        ...areas.flatMap((a) => assetsIn(mapAreaAssets, a)),
        ...validScenes(scenes).flatMap((s) => assetsIn(mapSceneAssets, s)),
        ...validRows(customEffects, StudioEffectSchema, 'effect').flatMap((e) =>
          assetsIn(mapEffectAssets, e),
        ),
        ...assetsIn(mapSoundAssets, sounds),
        ...assetsIn(mapShowDefaultsAssets, show),
      ].filter((used) => used === id).length
    },

    /**
     * Deletes a file and every reference to it: sheets, areas and scenes lose that picture,
     * track or font, sound slots go back to none, effects lose the
     * clips that needed it.
     */
    async deleteAsset(id: AssetId): Promise<void> {
      const drop = (used: AssetId) => (used === id ? null : used)
      await db.transaction(
        'rw',
        [db.assets, db.assetBlobs, db.units, db.areas, db.scenes, db.effects, db.settings],
        async () => {
          await db.assets.delete(id)
          await db.assetBlobs.delete(id)
          for (const effect of validRows(
            await db.effects.toArray(),
            StudioEffectSchema,
            'effect',
          )) {
            const next = mapEffectAssets(effect, drop)
            if (next !== effect) await db.effects.put({ ...next, updatedAt: now() })
          }
          for (const unit of await db.units.toArray()) {
            const next = mapUnitAssets(unit, drop)
            if (next !== unit) await db.units.put({ ...next, updatedAt: now() })
          }
          for (const area of await db.areas.toArray()) {
            const next = mapAreaAssets(area, drop)
            if (next !== area) await db.areas.put({ ...next, updatedAt: now() })
          }
          for (const scene of validScenes(await db.scenes.toArray())) {
            const next = mapSceneAssets(scene, drop)
            if (next !== scene) await db.scenes.put({ ...next, updatedAt: now() })
          }
          const sounds = await settings.getSoundSettings()
          const next = mapSoundAssets(sounds, drop)
          if (next !== sounds) await settings.saveSoundSettings(next)
          const show = await settings.getShowDefaults()
          const nextShow = mapShowDefaultsAssets(show, drop)
          if (nextShow !== show) await settings.saveShowDefaults(nextShow)
        },
      )
    },
  }
}
