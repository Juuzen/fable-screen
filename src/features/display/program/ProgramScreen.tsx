import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

import type { BattleState, LiveScene, ShowState } from '@/domain'

import { TransitionEffect } from '@/effects'

import { BattleField, BattleHud } from '../scene/BattleScene'
import { TextOverlayLayer } from '../text/TextOverlayLayer'
import { AmbienceLayer, type AmbienceTiming } from './AmbienceLayer'
import { NarrativeScene } from './NarrativeScene'
import { changeDelayOf, fadeSecondsOf, programOf, REDUCED_MOTION_MAX_SECONDS } from './program'

/** The blackout fades in and out over this time. */
export const BLACKOUT_FADE_SECONDS = 0.8
/** A picture slow to load does not hold the crossfade back longer than this. */
export const READY_TIMEOUT_MS = 1500

/**
 * The outgoing picture stays, fully visible, under the incoming one until that one is opaque
 * (it may still be loading: hence the timeout), then it goes. Fading only the incoming layer
 * keeps the brightness steady, where two layers fading against each other would dip.
 * `custom` is the timing of the incoming crossfade, handed to the outgoing layer by
 * AnimatePresence.
 */
const layerVariants: Variants = {
  hidden: { opacity: 0 },
  shown: ({ seconds, delay }: AmbienceTiming) => ({
    opacity: 1,
    transition: { duration: seconds, delay, ease: 'linear' },
  }),
  gone: ({ seconds, delay }: AmbienceTiming) => ({
    opacity: 0,
    transition: { delay: delay + seconds + READY_TIMEOUT_MS / 1000, duration: 0 },
  }),
}

/** The battle's panels have nothing coming in over them: they fade out by themselves. */
const hudVariants: Variants = {
  hidden: { opacity: 0 },
  shown: layerVariants.shown!,
  gone: ({ seconds, delay }: AmbienceTiming) => ({
    opacity: 0,
    transition: { duration: seconds, delay, ease: 'linear' },
  }),
}

/** The transition of the battle coming in; not one that had already happened. */
function TransitionLayer({ show }: { show: ShowState | null }) {
  const [settled, setSettled] = useState<number | null>(show?.cue ?? null)
  if (settled === null && show) setSettled(show.cue)
  if (!show?.transition || settled === null || settled === show.cue) return null
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="transition">
      <TransitionEffect
        key={show.cue}
        name={show.transition}
        seed={show.cue}
        onDone={() => setSettled(show.cue)}
      />
    </div>
  )
}

type LayerProps = {
  /** Stacking order: a newer program goes over the one it replaces. */
  order: number
  timing: AmbienceTiming
  ready: boolean
  testId: string
  children: ReactNode
}

function ProgramLayer({ order, timing, ready, testId, children }: LayerProps) {
  return (
    <motion.div
      className="absolute inset-0 bg-black"
      style={{ zIndex: order }}
      data-testid={testId}
      data-ready={ready}
      custom={timing}
      variants={layerVariants}
      initial="hidden"
      animate={ready ? 'shown' : 'hidden'}
      exit="gone"
    >
      {children}
    </motion.div>
  )
}

/** A narrative scene fades in once its picture is ready (or after READY_TIMEOUT_MS). */
function SceneLayer({
  scene,
  order,
  timing,
}: {
  scene: LiveScene
  order: number
  timing: AmbienceTiming
}) {
  const [ready, setReady] = useState(false)
  const markReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const timer = setTimeout(markReady, READY_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [markReady])

  return (
    <ProgramLayer order={order} timing={timing} ready={ready} testId="program-scene">
      <NarrativeScene scene={scene} onReady={markReady} />
    </ProgramLayer>
  )
}

type Props = {
  /** The battle as the players may see it (already projected). */
  battle: BattleState
  /** What is on air; null until the Master sends it. */
  show: ShowState | null
}

/**
 * Everything on the player screen: the scene on air, the battle or black, crossfading from
 * one to the next, the texts over them, and the blackout over all of it.
 */
export function ProgramScreen({ battle, show }: Props) {
  const reducedMotion = useReducedMotion() ?? false
  const program = programOf(show)
  const delay = changeDelayOf(show, reducedMotion)
  const timing: AmbienceTiming = { seconds: fadeSecondsOf(show, reducedMotion), delay }
  const effects = show?.effects ?? []
  // Effects changed by hand have their own time; the others follow the picture.
  const effectSeconds = delay > 0 ? 0 : (show?.effectsFadeSeconds ?? 0)
  const order = show?.cue ?? 0
  const blackoutSeconds = reducedMotion
    ? Math.min(BLACKOUT_FADE_SECONDS, REDUCED_MOTION_MAX_SECONDS)
    : BLACKOUT_FADE_SECONDS

  return (
    <div className="absolute inset-0 bg-black" data-testid="program-screen">
      {/* Own stacking context: the layers' order never reaches the blackout or the overlays. */}
      <div className="absolute inset-0 isolate">
        <AnimatePresence initial={false} custom={timing}>
          {program.kind === 'scene' ? (
            <SceneLayer key={program.key} scene={program.scene} order={order} timing={timing} />
          ) : (
            <ProgramLayer
              key={program.key}
              order={order}
              timing={timing}
              ready
              testId={`program-${program.kind}`}
            >
              {program.kind === 'battle' && <BattleField battle={battle} />}
            </ProgramLayer>
          )}
        </AnimatePresence>
      </div>

      <AmbienceLayer effects={effects} timing={{ seconds: effectSeconds, delay }} />

      <AnimatePresence initial={false} custom={timing}>
        {program.kind === 'battle' && (
          <motion.div
            key={program.key}
            // Isolated: the panels' own z-index must not lift them over a transition.
            className="absolute inset-0 isolate"
            custom={timing}
            variants={hudVariants}
            initial="hidden"
            animate="shown"
            exit="gone"
          >
            <BattleHud battle={battle} />
          </motion.div>
        )}
      </AnimatePresence>

      <TextOverlayLayer show={show} />

      <TransitionLayer show={show} />

      <AnimatePresence>
        {show?.blackout.on && (
          <motion.div
            key="blackout"
            data-testid="blackout"
            className="absolute inset-0 bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: blackoutSeconds, ease: 'easeInOut' }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
