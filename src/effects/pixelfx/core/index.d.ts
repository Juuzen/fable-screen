/** Only what Fable Screen uses. */
export type Frame = {
  w: number
  h: number
  ox: number
  oy: number
  color: Uint32Array
  light: Uint32Array
}
export type EffectMeta = {
  name: string
  /** Canvas size, and where the effect's own origin sits in it. */
  size: [number, number]
  origin: [number, number]
  duration: number
  loop: boolean
  options?: Record<string, unknown>
}
export type EffectModule = { meta: EffectMeta }
export type Fx = {
  readonly t: number
  update: (dt: number) => void
  draw: (frame: Frame, layer?: 'back' | 'front') => void
  stop: () => void
  done: () => boolean
}
export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame
export function clearFrame(frame: Frame): Frame
export function createFx(module: EffectModule, options?: Record<string, unknown>): Fx
export function composite(
  frame: Frame,
  out: Uint8ClampedArray,
  background?: number | Uint32Array | null,
  light?: number,
): Uint8ClampedArray
