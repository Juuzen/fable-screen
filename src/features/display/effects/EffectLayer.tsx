import { useEffect, type RefObject } from 'react'

import { LibraryVideo } from '@/app/assets/LibraryVideo'
import { EffectPlayer, shakeAt } from '@/effects'

import { useChoreoStore } from '../choreography/choreoStore'

/** Plays the pictures of the action in progress, and throws the field about when it says so. */
export function EffectLayer({ field }: { field: RefObject<HTMLDivElement | null> }) {
  const runId = useChoreoStore((s) => s.stage?.runId)
  const plan = useChoreoStore((s) => s.stage?.plan)
  const clock = useChoreoStore((s) => s.stage?.clock)

  useEffect(() => {
    if (!plan || !clock || !plan.clips.some((c) => c.source === 'field:shake')) return
    const box = field.current
    let request = 0
    const tick = () => {
      request = requestAnimationFrame(tick)
      const { x, y } = shakeAt(plan, clock.now())
      if (box) box.style.translate = `${x}px ${y}px`
    }
    tick()
    return () => {
      cancelAnimationFrame(request)
      if (box) box.style.translate = ''
    }
  }, [plan, clock, field])

  if (!plan || !clock || plan.clips.length === 0) return null
  return (
    <div className="absolute inset-0" style={{ zIndex: 1250 }}>
      <EffectPlayer key={runId} plan={plan} clock={clock} Video={LibraryVideo} />
    </div>
  )
}
