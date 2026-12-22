import { Dexie } from 'dexie'

import {
  isBattleScene,
  pruneLayout,
  SceneSchema,
  type BattleScene,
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
    /** The scenes of an area in the GM's order; without an area, every scene, area by area. */
    async listScenes(areaId?: string): Promise<Scene[]> {
      if (areaId !== undefined) {
        const rows = await db.scenes
          .where('[areaId+order]')
          .between([areaId, Dexie.minKey], [areaId, Dexie.maxKey])
          .toArray()
        return validScenes(rows).sort(byOrder)
      }
      const areaOrder = new Map((await areas.listAreas()).map((a) => [a.id, a.order]))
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
  }
}
