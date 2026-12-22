import { z } from 'zod'

/**
 * Visual effects that ship with the app, drawn in code by the Display. The GM can add
 * effects too, composed in the Effect Studio: both are named by an EffectRef.
 */
export const BUILTIN_EFFECTS = [
  'slash',
  'impact',
  'fire',
  'ice',
  'thunder',
  'light',
  'shadow',
] as const
export const EffectIdSchema = z.enum(BUILTIN_EFFECTS)
export type EffectId = z.infer<typeof EffectIdSchema>

export const CUSTOM_EFFECT_PREFIX = 'custom:'

export const READY_EFFECT_PREFIX = 'ready:'

type CustomRef = `${typeof CUSTOM_EFFECT_PREFIX}${string}`
type ReadyRef = `${typeof READY_EFFECT_PREFIX}${string}`

/** The effect of an action: a built-in drawing, a ready composition, or one the GM made. */
export type EffectRef = EffectId | CustomRef | ReadyRef

const named = <T extends string>(prefix: string) =>
  z.custom<T>((v) => typeof v === 'string' && v.startsWith(prefix) && v.length > prefix.length)

export const EffectRefSchema = z.union([
  EffectIdSchema,
  named<CustomRef>(CUSTOM_EFFECT_PREFIX),
  named<ReadyRef>(READY_EFFECT_PREFIX),
])

export const customEffectRef = (id: string): EffectRef => `${CUSTOM_EFFECT_PREFIX}${id}`

/** Id of the custom effect an EffectRef points to; null for built-in effects. */
export function customEffectId(ref: EffectRef | null): string | null {
  return ref?.startsWith(CUSTOM_EFFECT_PREFIX) ? ref.slice(CUSTOM_EFFECT_PREFIX.length) : null
}

export const readyEffectRef = (id: string): EffectRef => `${READY_EFFECT_PREFIX}${id}`

/** Id of the ready composition an EffectRef points to; null for the others. */
export function readyEffectId(ref: EffectRef | null): string | null {
  return ref?.startsWith(READY_EFFECT_PREFIX) ? ref.slice(READY_EFFECT_PREFIX.length) : null
}

export const isBuiltinEffect = (ref: EffectRef): ref is EffectId =>
  (BUILTIN_EFFECTS as readonly string[]).includes(ref)
