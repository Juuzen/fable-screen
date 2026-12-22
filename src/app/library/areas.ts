import { AreaSchema, isEncounter, type Area, type AssetId, type Scene } from '@/domain'
import type { LibraryDb } from '@/infra/library/libraryDb'

import { validAreas, byOrder } from './rows'

/** The places of the campaign. */
export function createAreaLibrary(db: LibraryDb, now: () => number) {
  return {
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

    /**
     * Deletes an area. Its scenes go with it, or stay without an area; its encounters always
     * stay: they have a section of their own.
     */
    async deleteArea(id: string, scenes: 'delete' | 'keep'): Promise<void> {
      await db.transaction('rw', db.areas, db.scenes, async () => {
        await db.areas.delete(id)
        const inArea = await db.scenes.where('areaId').equals(id).toArray()
        const goes = (s: Scene) => scenes === 'delete' && !isEncounter(s)
        await db.scenes.bulkDelete(inArea.filter(goes).map((s) => s.id))
        await db.scenes.bulkPut(inArea.filter((s) => !goes(s)).map((s) => ({ ...s, areaId: null })))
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
  }
}

export type AreaLibrary = ReturnType<typeof createAreaLibrary>
