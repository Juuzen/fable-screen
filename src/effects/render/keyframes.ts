export type Ease = 'inOut' | 'in' | 'out'

const EASES: Record<Ease, (u: number) => number> = {
  inOut: (u) => u * u * (3 - 2 * u),
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
}

/** The value at `u` (0–1 of the whole), easing between one key and the next. */
export function valueAt(
  keys: readonly number[],
  u: number,
  ease: Ease = 'inOut',
  times?: readonly number[],
): number {
  const timeOf = (i: number) => times?.[i] ?? i / (keys.length - 1)
  const last = keys.length - 1
  if (u <= timeOf(0)) return keys[0]!
  if (u >= timeOf(last)) return keys[last]!
  let i = 0
  while (u >= timeOf(i + 1)) i++
  const within = (u - timeOf(i)) / (timeOf(i + 1) - timeOf(i))
  return keys[i]! + (keys[i + 1]! - keys[i]!) * EASES[ease](within)
}
