import { customEffectRef } from '@/domain'
import { StudioEffectSchema, type StudioEffect } from '@/effects'
import type { LibraryDb } from '@/infra/library/libraryDb'

import { validRows, byName } from './rows'

/** The GM's effects, composed in the Studio. */
export function createEffectLibrary(db: LibraryDb, now: () => number) {
  return {
    async listEffects(): Promise<StudioEffect[]> {
      return validRows(await db.effects.toArray(), StudioEffectSchema, 'effect').sort(byName)
    },

    async saveEffect(effect: StudioEffect): Promise<StudioEffect> {
      const parsed = StudioEffectSchema.parse({ ...effect, updatedAt: now() })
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
  }
}

export type EffectLibrary = ReturnType<typeof createEffectLibrary>
