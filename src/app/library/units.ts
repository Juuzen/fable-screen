import {
  isBattleScene,
  pruneLayout,
  UnitSchema,
  type PartyWriteBack,
  type Unit,
  type UnitId,
  type UnitKind,
} from '@/domain'
import type { LibraryDb } from '@/infra/library/libraryDb'

import { validUnits, byName } from './rows'

/** Unit sheets: the party and the bestiary. */
export function createUnitLibrary(db: LibraryDb, now: () => number) {
  return {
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
