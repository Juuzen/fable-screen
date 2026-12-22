import { createContext, useContext, useEffect, useRef } from 'react'

/** Draws a moment of the sequence, in ms. */
export type Draw = (ms: number) => void

/** What moves with the clock registers here: one loop drives them all (see EffectPlayer). */
export const TickContext = createContext<Set<Draw>>(new Set())

export function useTick(draw: Draw) {
  const all = useContext(TickContext)
  const latest = useRef(draw)
  useEffect(() => {
    latest.current = draw
  })
  useEffect(() => {
    const tick: Draw = (ms) => latest.current(ms)
    all.add(tick)
    return () => void all.delete(tick)
  }, [all])
}

/** When the clip around a drawing starts, in ms. */
export const ClipStartContext = createContext(0)
