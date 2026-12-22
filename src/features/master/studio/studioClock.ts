import type { EffectClock } from '@/effects'

/** The time shown in the Studio: it runs, stands still, and goes where the GM drags it. */
export type StudioClock = EffectClock & {
  play: () => void
  pause: () => void
  seek: (ms: number) => void
  isPlaying: () => boolean
  /** Told when it starts or stops, not at every instant. */
  subscribe: (listener: () => void) => () => void
}

export function createStudioClock(time = () => performance.now()): StudioClock {
  const listeners = new Set<() => void>()
  let stoodAt = 0
  let runningSince: number | null = null
  const now = () => (runningSince === null ? stoodAt : stoodAt + time() - runningSince)
  const change = (ms: number, running: boolean) => {
    const was = runningSince !== null
    stoodAt = Math.max(0, ms)
    runningSince = running ? time() : null
    if (was !== running) for (const listener of listeners) listener()
  }
  return {
    now,
    play: () => change(now(), true),
    pause: () => change(now(), false),
    seek: (ms) => change(ms, runningSince !== null),
    isPlaying: () => runningSince !== null,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
