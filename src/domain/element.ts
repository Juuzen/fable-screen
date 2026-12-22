import { z } from 'zod'

/** Damage types of Fabula Ultima. */
export const ELEMENTS = [
  'fire',
  'ice',
  'earth',
  'air',
  'poison',
  'bolt',
  'light',
  'dark',
  'physical',
  'nonElemental',
] as const
export const ElementSchema = z.enum(ELEMENTS)
export type Element = z.infer<typeof ElementSchema>
