import type { z } from 'zod'

import { AreaSchema, SceneSchema, UnitSchema, type Area, type Scene, type Unit } from '@/domain'

/** The rows that hold together; a bad one is reported and left out, never shown. */
export function validRows<T>(rows: unknown[], schema: z.ZodType<T>, what: string): T[] {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row)
    if (parsed.success) return [parsed.data]
    console.warn(`Ignoring invalid ${what}`, parsed.error)
    return []
  })
}

export const validUnits = (rows: unknown[]) => validRows<Unit>(rows, UnitSchema, 'unit sheet')
export const validScenes = (rows: unknown[]) => validRows<Scene>(rows, SceneSchema, 'scene')
export const validAreas = (rows: unknown[]) => validRows<Area>(rows, AreaSchema, 'area')

export const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

/** Areas and scenes in the GM's order; equal positions (never expected) fall back to the name. */
export const byOrder = <T extends { order: number; name: string }>(a: T, b: T) =>
  a.order - b.order || a.name.localeCompare(b.name)
