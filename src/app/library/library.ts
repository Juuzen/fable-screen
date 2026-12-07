import { Dexie } from 'dexie'
import type { z } from 'zod'

import {
  AreaSchema,
  AssetMetaSchema,
  classifyFile,
  createDefaultSoundSettings,
  customEffectRef,
  CustomEffectSchema,
  DEFAULT_FONT_ID,
  DEFAULT_SHOW_DEFAULTS,
  fitsRole,
  fontAssetId,
  isBattleScene,
  pruneLayout,
  SceneSchema,
  ShowDefaultsSchema,
  SoundSettingsSchema,
  UnitSchema,
  type Area,
  type AssetId,
  type AssetMeta,
  type AssetRole,
  type BattleScene,
  type CustomEffect,
  type NewScene,
  type Scene,
  type ShowDefaults,
  type SoundSettings,
  type PartyWriteBack,
  type Unit,
  type UnitId,
  type UnitKind,
} from '@/domain'
import { LibraryDb } from '@/infra/library/libraryDb'

function validUnits(rows: unknown[]): Unit[] {
  return rows.flatMap((row) => {
    const parsed = UnitSchema.safeParse(row)
    if (parsed.success) return [parsed.data]
    console.warn('Ignoring invalid unit sheet', parsed.error)
    return []
  })
}

function validRows<T>(rows: unknown[], schema: z.ZodType<T>, what: string): T[] {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row)
    if (parsed.success) return [parsed.data]
    console.warn(`Ignoring invalid ${what}`, parsed.error)
    return []
  })
}

const SOUNDS_KEY = 'sounds'
const SHOW_DEFAULTS_KEY = 'show'

const validScenes = (rows: unknown[]) => validRows<Scene>(rows, SceneSchema, 'scene')
const validAreas = (rows: unknown[]) => validRows<Area>(rows, AreaSchema, 'area')

/** Areas and scenes in the GM's order; equal positions (never expected) fall back to the name. */
const byOrder = <T extends { order: number; name: string }>(a: T, b: T) =>
  a.order - b.order || a.name.localeCompare(b.name)

/** A scene with every reference to a file removed (see deleteAsset); the same object if none. */
function withoutAsset(scene: Scene, id: AssetId): Scene {
  const clear = (v: string | null) => (v === id ? null : v)
  if (isBattleScene(scene)) {
    if (scene.backgroundAssetId !== id && scene.musicAssetId !== id) return scene
    return {
      ...scene,
      backgroundAssetId: clear(scene.backgroundAssetId),
      musicAssetId: clear(scene.musicAssetId),
    }
  }
  const usesFont = scene.texts.some((t) => fontAssetId(t.style.fontId) === id)
  if (scene.media?.assetId !== id && scene.audio.assetId !== id && !usesFont) return scene
  return {
    ...scene,
    media: scene.media?.assetId === id ? null : scene.media,
    audio: { ...scene.audio, assetId: clear(scene.audio.assetId) },
    // A text whose font is gone keeps its words, in the default font.
    texts: scene.texts.map((t) =>
      fontAssetId(t.style.fontId) === id
        ? { ...t, style: { ...t.style, fontId: DEFAULT_FONT_ID } }
        : t,
    ),
  }
}

/** How many references to a file a scene holds. */
function sceneUsage(scene: Scene, id: AssetId): number {
  if (isBattleScene(scene)) {
    return Number(scene.backgroundAssetId === id) + Number(scene.musicAssetId === id)
  }
  return (
    Number(scene.media?.assetId === id) +
    Number(scene.audio.assetId === id) +
    scene.texts.filter((t) => fontAssetId(t.style.fontId) === id).length
  )
}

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

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

export type Library = ReturnType<typeof createLibrary>

/** Reads and writes the preparation libraries. Everything written is validated first. */
export function createLibrary(db: LibraryDb = new LibraryDb(), now: () => number = Date.now) {
  return {
    db,

    async listUnits(kind: UnitKind): Promise<Unit[]> {
      return validUnits(await db.units.where('kind').equals(kind).toArray()).sort(byName)
    },

    async getUnits(ids: readonly UnitId[]): Promise<Map<UnitId, Unit>> {
      const rows = await db.units.bulkGet([...ids])
      return new Map(validUnits(rows.filter(Boolean)).map((u) => [u.id, u]))
    },

    async saveUnit(unit: Unit): Promise<Unit> {
      const parsed = UnitSchema.parse({ ...unit, updatedAt: now() })
      await db.units.put(parsed)
      return parsed
    },

    /** Deletes a sheet and drops it from every scene that used it. */
    async deleteUnit(id: UnitId): Promise<void> {
      await db.transaction('rw', db.units, db.scenes, async () => {
        await db.units.delete(id)
        const scenes = (await db.scenes.toArray()).filter(isBattleScene)
        for (const scene of scenes) {
          const partyUnitIds = scene.partyUnitIds.filter((u) => u !== id)
          const enemies = scene.enemies.filter((e) => e.unitId !== id)
          if (
            partyUnitIds.length !== scene.partyUnitIds.length ||
            enemies.length !== scene.enemies.length
          ) {
            const layout = pruneLayout({ partyUnitIds, enemies, layout: scene.layout ?? {} })
            await db.scenes.put({ ...scene, partyUnitIds, enemies, layout, updatedAt: now() })
          }
        }
      })
    },

    // ── Areas ──────────────────────────────────────────────────────────────

    /** Every area, in the GM's order. */
    async listAreas(): Promise<Area[]> {
      return validAreas(await db.areas.toArray()).sort(byOrder)
    },

    async getArea(id: string): Promise<Area | undefined> {
      const row = await db.areas.get(id)
      return row ? validAreas([row])[0] : undefined
    },

    /** Adds an area at the end of the list. */
    async createArea(name: string, coverAssetId: AssetId | null = null): Promise<Area> {
      return db.transaction('rw', db.areas, async () => {
        const last = await db.areas.orderBy('order').last()
        const area = AreaSchema.parse({
          id: crypto.randomUUID(),
          name,
          coverAssetId,
          order: last ? last.order + 1 : 0,
          updatedAt: now(),
        })
        await db.areas.put(area)
        return area
      })
    },

    /** Saves the name and cover of an area (its position changes with reorderAreas). */
    async saveArea(area: Area): Promise<Area> {
      const parsed = AreaSchema.parse({ ...area, updatedAt: now() })
      await db.areas.put(parsed)
      return parsed
    },

    /** Deletes an area together with its scenes. */
    async deleteArea(id: string): Promise<void> {
      await db.transaction('rw', db.areas, db.scenes, async () => {
        await db.areas.delete(id)
        await db.scenes.where('areaId').equals(id).delete()
      })
    },

    /** Puts the areas in the given order; areas left out keep their place after them. */
    async reorderAreas(ids: readonly string[]): Promise<void> {
      await db.transaction('rw', db.areas, async () => {
        const areas = validAreas(await db.areas.toArray()).sort(byOrder)
        const rank = (a: Area) => {
          const i = ids.indexOf(a.id)
          return i === -1 ? ids.length : i
        }
        const sorted = [...areas].sort((a, b) => rank(a) - rank(b))
        await db.areas.bulkPut(
          sorted.flatMap((area, order) => (area.order === order ? [] : [{ ...area, order }])),
        )
      })
    },

    /** The first area, created with this name when there is none (somewhere to put a scene). */
    async ensureArea(name: string): Promise<Area> {
      const [first] = await this.listAreas()
      return first ?? this.createArea(name)
    },

    // ── Scenes ─────────────────────────────────────────────────────────────

    /** The scenes of an area in the GM's order; without an area, every scene, area by area. */
    async listScenes(areaId?: string): Promise<Scene[]> {
      if (areaId !== undefined) {
        const rows = await db.scenes
          .where('[areaId+order]')
          .between([areaId, Dexie.minKey], [areaId, Dexie.maxKey])
          .toArray()
        return validScenes(rows).sort(byOrder)
      }
      const areaOrder = new Map((await this.listAreas()).map((a) => [a.id, a.order]))
      const rank = (s: Scene) => areaOrder.get(s.areaId) ?? Number.MAX_SAFE_INTEGER
      return validScenes(await db.scenes.toArray()).sort(
        (a, b) => rank(a) - rank(b) || byOrder(a, b),
      )
    },

    /** Battle scenes only, by name: what can be loaded on the field. */
    async listBattleScenes(): Promise<BattleScene[]> {
      return validScenes(await db.scenes.toArray())
        .filter(isBattleScene)
        .sort(byName)
    },

    async getScene(id: string): Promise<Scene | undefined> {
      const row = await db.scenes.get(id)
      return row ? validScenes([row])[0] : undefined
    },

    /** Adds a scene at the end of an area. */
    async addScene(scene: NewScene, areaId: string): Promise<Scene> {
      return db.transaction('rw', db.scenes, async () => {
        const last = await db.scenes
          .where('[areaId+order]')
          .between([areaId, Dexie.minKey], [areaId, Dexie.maxKey])
          .last()
        return this.saveScene({ ...scene, areaId, order: last ? last.order + 1 : 0, updatedAt: 0 })
      })
    },

    async saveScene<S extends Scene>(scene: S): Promise<S> {
      const parsed = SceneSchema.parse({ ...scene, updatedAt: now() })
      if (isBattleScene(parsed)) parsed.layout = pruneLayout(parsed)
      await db.scenes.put(parsed)
      return parsed as S
    },

    /** How many scenes each area holds, by area id (areas without scenes are missing). */
    async sceneCounts(): Promise<Record<string, number>> {
      const counts: Record<string, number> = {}
      for (const areaId of await db.scenes.orderBy('areaId').keys()) {
        const key = String(areaId)
        counts[key] = (counts[key] ?? 0) + 1
      }
      return counts
    },

    async deleteScene(id: string): Promise<void> {
      await db.scenes.delete(id)
    },

    /**
     * Moves a scene to a position of an area (its own, to reorder it, or another). Both areas
     * are renumbered from 0, so positions stay dense.
     */
    async moveScene(id: string, areaId: string, index: number): Promise<void> {
      await db.transaction('rw', db.scenes, async () => {
        const scene = await this.getScene(id)
        if (!scene) return
        const siblings = async (area: string) =>
          (await this.listScenes(area)).filter((s) => s.id !== id)
        const target = await siblings(areaId)
        const at = Math.min(Math.max(Math.round(index), 0), target.length)
        target.splice(at, 0, { ...scene, areaId, updatedAt: now() })
        const changed = target.flatMap((s, order) =>
          s.id === id || s.order !== order ? [{ ...s, order }] : [],
        )
        if (scene.areaId !== areaId) {
          for (const [order, s] of (await siblings(scene.areaId)).entries()) {
            if (s.order !== order) changed.push({ ...s, order })
          }
        }
        await db.scenes.bulkPut(changed)
      })
    },

    /** Party members left the field: their sheets keep the PV/PM they had. */
    async writeBackParty(updates: readonly PartyWriteBack[]): Promise<void> {
      if (updates.length === 0) return
      await db.transaction('rw', db.units, async () => {
        for (const { unitId, hp, mp } of updates) {
          const unit = await db.units.get(unitId)
          if (!unit || unit.kind !== 'party') continue
          await db.units.put({
            ...unit,
            hp: Math.min(Math.max(hp, 0), unit.maxHp),
            mp: Math.min(Math.max(mp, 0), unit.maxMp),
            updatedAt: now(),
          })
        }
      })
    },

    // ── Files ──────────────────────────────────────────────────────────────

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

    async getAssetBlob(id: AssetId): Promise<Blob | undefined> {
      const row = await db.assetBlobs.get(id)
      return row ? new Blob([row.data], { type: row.mime }) : undefined
    },

    async renameAsset(id: AssetId, name: string): Promise<void> {
      const trimmed = name.trim().slice(0, 120)
      if (trimmed) await db.assets.update(id, { name: trimmed })
    },

    /**
     * How many sheets, areas, scenes, effects and sound slots use a file (to warn before
     * deleting).
     */
    async assetUsage(id: AssetId): Promise<number> {
      const [units, areas, scenes, effects, sounds] = await Promise.all([
        db.units.toArray(),
        db.areas.toArray(),
        db.scenes.toArray(),
        db.effects.toArray(),
        this.getSoundSettings(),
      ])
      const inUnits = units.reduce(
        (n, u) =>
          n +
          Number(u.spriteAssetId === id || u.portraitAssetId === id) +
          u.abilities.filter((a) => a.soundAssetId === id).length,
        0,
      )
      const inAreas = areas.filter((a) => a.coverAssetId === id).length
      const inScenes = validScenes(scenes).reduce((n, s) => n + sceneUsage(s, id), 0)
      const inEffects = effects.filter((e) => e.videoAssetId === id || e.soundAssetId === id).length
      const inSounds = [
        ...Object.values(sounds.system),
        ...Object.values(sounds.effects),
        ...Object.values(sounds.outcomes).map((o) => o.assetId),
      ].filter((v) => v === id).length
      return inUnits + inAreas + inScenes + inEffects + inSounds
    },

    /**
     * Deletes a file and every reference to it: sheets, areas and scenes lose that picture,
     * track or font, sound slots go back to none, custom effects made of that video are
     * deleted too.
     */
    async deleteAsset(id: AssetId): Promise<void> {
      const doomed = (await db.effects.toArray()).filter((e) => e.videoAssetId === id)
      for (const effect of doomed) await this.deleteEffect(effect.id)
      await db.transaction(
        'rw',
        [db.assets, db.assetBlobs, db.units, db.areas, db.scenes, db.effects, db.settings],
        async () => {
          await db.assets.delete(id)
          await db.assetBlobs.delete(id)
          const clear = (v: string | null) => (v === id ? null : v)
          for (const u of await db.units.toArray()) {
            const next = {
              ...u,
              spriteAssetId: clear(u.spriteAssetId),
              portraitAssetId: clear(u.portraitAssetId),
              abilities: u.abilities.map((a) => ({
                ...a,
                soundAssetId: clear(a.soundAssetId ?? null),
              })),
            }
            if (JSON.stringify(next) !== JSON.stringify(u))
              await db.units.put({ ...next, updatedAt: now() })
          }
          for (const a of await db.areas.toArray()) {
            if (a.coverAssetId === id)
              await db.areas.put({ ...a, coverAssetId: null, updatedAt: now() })
          }
          for (const s of validScenes(await db.scenes.toArray())) {
            const next = withoutAsset(s, id)
            if (next !== s) await db.scenes.put({ ...next, updatedAt: now() })
          }
          for (const e of await db.effects.toArray()) {
            if (e.soundAssetId === id)
              await db.effects.put({ ...e, soundAssetId: null, updatedAt: now() })
          }
          const sounds = await this.getSoundSettings()
          const unset = <K extends string>(r: Record<K, string | null>) =>
            Object.fromEntries(
              Object.entries(r).map(([k, v]) => [k, v === id ? null : v]),
            ) as Record<K, string | null>
          await db.settings.put({
            key: SOUNDS_KEY,
            value: {
              system: unset(sounds.system),
              effects: unset(sounds.effects),
              outcomes: {
                victory: {
                  ...sounds.outcomes.victory,
                  assetId: clear(sounds.outcomes.victory.assetId),
                },
                defeat: {
                  ...sounds.outcomes.defeat,
                  assetId: clear(sounds.outcomes.defeat.assetId),
                },
              },
            },
          })
        },
      )
    },

    // ── Custom effects ─────────────────────────────────────────────────────

    async listEffects(): Promise<CustomEffect[]> {
      return validRows(await db.effects.toArray(), CustomEffectSchema, 'custom effect').sort(byName)
    },

    async saveEffect(effect: CustomEffect): Promise<CustomEffect> {
      const parsed = CustomEffectSchema.parse({ ...effect, updatedAt: now() })
      await db.effects.put(parsed)
      return parsed
    },

    /** Deletes a custom effect; abilities that used it go back to no effect. */
    async deleteEffect(id: string): Promise<void> {
      const ref = customEffectRef(id)
      await db.transaction('rw', db.effects, db.units, async () => {
        await db.effects.delete(id)
        for (const u of await db.units.toArray()) {
          if (u.abilities.some((a) => a.effect === ref)) {
            await db.units.put({
              ...u,
              abilities: u.abilities.map((a) => (a.effect === ref ? { ...a, effect: null } : a)),
              updatedAt: now(),
            })
          }
        }
      })
    },

    // ── Sounds ─────────────────────────────────────────────────────────────

    async getSoundSettings(): Promise<SoundSettings> {
      const row = await db.settings.get(SOUNDS_KEY)
      if (!row) return createDefaultSoundSettings()
      // Missing slots (e.g. an effect added later) fall back to none.
      const defaults = createDefaultSoundSettings()
      const value = row.value as Partial<SoundSettings> | undefined
      const parsed = SoundSettingsSchema.safeParse({
        system: { ...defaults.system, ...value?.system },
        effects: { ...defaults.effects, ...value?.effects },
        outcomes: {
          victory: { ...defaults.outcomes.victory, ...value?.outcomes?.victory },
          defeat: { ...defaults.outcomes.defeat, ...value?.outcomes?.defeat },
        },
      })
      return parsed.success ? parsed.data : defaults
    },

    async saveSoundSettings(settings: SoundSettings): Promise<void> {
      await db.settings.put({ key: SOUNDS_KEY, value: SoundSettingsSchema.parse(settings) })
    },

    // ── Show ───────────────────────────────────────────────────────────────

    /** Transition and fade timings of scenes that set none; missing values use the defaults. */
    async getShowDefaults(): Promise<ShowDefaults> {
      const row = await db.settings.get(SHOW_DEFAULTS_KEY)
      const parsed = ShowDefaultsSchema.safeParse({
        ...DEFAULT_SHOW_DEFAULTS,
        ...(row?.value as Partial<ShowDefaults> | undefined),
      })
      return parsed.success ? parsed.data : { ...DEFAULT_SHOW_DEFAULTS }
    },

    async saveShowDefaults(defaults: ShowDefaults): Promise<void> {
      await db.settings.put({ key: SHOW_DEFAULTS_KEY, value: ShowDefaultsSchema.parse(defaults) })
    },

    /** "Riposo": every party sheet back to full PV and PM. */
    async restParty(): Promise<void> {
      await db.transaction('rw', db.units, async () => {
        const party = await db.units.where('kind').equals('party').toArray()
        await db.units.bulkPut(
          party.map((u) => ({ ...u, hp: u.maxHp, mp: u.maxMp, updatedAt: now() })),
        )
      })
    },
  }
}

/** The Master's library. Only the Master window reads or writes it. */
export const library = createLibrary()
