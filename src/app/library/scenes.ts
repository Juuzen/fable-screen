import { Dexie } from 'dexie'

import {
  isEncounter,
  pruneLayout,
  SceneSchema,
  type Encounter,
  type NewScene,
  type Scene,
} from '@/domain'
import type { LibraryDb } from '@/infra/library/libraryDb'

import type { AreaLibrary } from './areas'
import { validScenes, byName, byOrder } from './rows'

/** The scenes of every area, in the GM's order. */
export function createSceneLibrary(
  db: LibraryDb,
  now: () => number,
  areas: Pick<AreaLibrary, 'listAreas'>,
) {
  return {
    /**
     * The scenes and encounters of an area in the GM's order; null = those in no area; without
     * an area, all of them, area by area.
     */
    async listScenes(areaId?: string | null): Promise<Scene[]> {
      if (areaId === null) {
        // IndexedDB does not index null: these are found by looking at every row.
        const rows = await db.scenes.filter((s) => s.areaId === null).toArray()
        return validScenes(rows).sort(byOrder)
      }
      if (areaId !== undefined) {
        const rows = await db.scenes
          .where('[areaId+order]')
          .between([areaId, Dexie.minKey], [areaId, Dexie.maxKey])
          .toArray()
        return validScenes(rows).sort(byOrder)
      }
      const areaOrder = new Map((await areas.listAreas()).map((a) => [a.id, a.order]))
      const rank = (s: Scene) => areaOrder.get(s.areaId ?? '') ?? Number.MAX_SAFE_INTEGER
      return validScenes(await db.scenes.toArray()).sort(
        (a, b) => rank(a) - rank(b) || byOrder(a, b),
      )
    },

    /** Every encounter, by name, whatever its area. */
    async listEncounters(): Promise<Encounter[]> {
      return validScenes(await db.scenes.toArray())
        .filter(isEncounter)
        .sort(byName)
    },

    async getScene(id: string): Promise<Scene | undefined> {
      const row = await db.scenes.get(id)
      return row ? validScenes([row])[0] : undefined
    },

    /** Adds a scene at the end of an area (null = in no area). */
    async addScene(scene: NewScene, areaId: string | null): Promise<Scene> {
      return db.transaction('rw', db.scenes, async () => {
        const last = (await this.listScenes(areaId)).at(-1)
        return this.saveScene({ ...scene, areaId, order: last ? last.order + 1 : 0, updatedAt: 0 })
      })
    },

    async saveScene<S extends Scene>(scene: S): Promise<S> {
      const parsed = SceneSchema.parse({ ...scene, updatedAt: now() })
      if (isEncounter(parsed)) parsed.layout = pruneLayout(parsed)
      await db.scenes.put(parsed)
      return parsed as S
    },

    /** A copy of a scene, right after it. */
    async duplicateScene(id: string, name: string): Promise<Scene | undefined> {
      return db.transaction('rw', db.scenes, async () => {
        const scene = await this.getScene(id)
        if (!scene) return undefined
        const copy = await this.addScene({ ...scene, id: crypto.randomUUID(), name }, scene.areaId)
        const at = (await this.listScenes(scene.areaId)).findIndex((s) => s.id === id)
        await this.moveScene(copy.id, scene.areaId, at + 1)
        return copy
      })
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
    async moveScene(id: string, areaId: string | null, index: number): Promise<void> {
      await db.transaction('rw', db.scenes, async () => {
        const scene = await this.getScene(id)
        if (!scene) return
        const siblings = async (area: string | null) =>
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
  }
}
