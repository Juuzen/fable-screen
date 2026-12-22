import { useContext, useRef, type SVGProps } from 'react'

import { valueAt, type Ease } from './keyframes'
import { ClipStartContext, useTick } from './ticker'

type Shape = 'circle' | 'line' | 'polygon' | 'polyline' | 'rect'
type Frames = Partial<
  Record<'opacity' | 'scale' | 'scaleY' | 'y' | 'rotate' | 'pathLength', readonly number[]>
>

type Props = Omit<SVGProps<SVGElement>, 'ref'> & {
  as: Shape
  frames: Frames
  /** Seconds from the start of the clip, and how long it lasts. */
  duration: number
  delay?: number
  times?: readonly number[]
  ease?: Ease
  /** Fixed rotation, in degrees. */
  turned?: number
}

/**
 * A shape that moves through its keyframes with the clock of the effect, not on its own: it can
 * stand still, go back and be looked at in the middle.
 */
export function Timed({
  as,
  frames,
  duration,
  delay = 0,
  times,
  ease,
  turned = 0,
  style,
  ...shape
}: Props) {
  const element = useRef<SVGCircleElement>(null)
  const startMs = useContext(ClipStartContext)

  useTick((ms) => {
    if (!element.current) return
    const u = (ms - startMs - delay * 1000) / (duration * 1000)
    const at = (key: keyof Frames, otherwise: number) => {
      const keys = frames[key]
      return keys ? valueAt(keys, u, ease, times) : otherwise
    }
    const css = element.current.style
    css.opacity = String(at('opacity', 1))
    css.transform = `translateY(${at('y', 0)}px) rotate(${turned + at('rotate', 0)}deg) scale(${at('scale', 1)}) scaleY(${at('scaleY', 1)})`
    if (frames.pathLength) css.strokeDasharray = `${at('pathLength', 1)} 1`
  })

  const Tag = as as 'circle'
  return (
    <Tag
      ref={element}
      {...(shape as SVGProps<SVGCircleElement>)}
      {...(frames.pathLength && { pathLength: 1 })}
      style={{ transformBox: 'fill-box', transformOrigin: 'center', opacity: 0, ...style }}
    />
  )
}
