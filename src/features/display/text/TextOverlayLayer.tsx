import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { useState } from 'react'

import { HEADING_ID, type LiveHeading, type ShowState } from '@/domain'

import { fadeSecondsOf, REDUCED_MOTION_MAX_SECONDS } from '../program/program'
import { HeadingText } from './HeadingText'
import { OverlayText } from './OverlayText'
import { QUICK_TEXT_POSITION } from './textBox'

/** Texts fade in and out over this time. */
export const TEXT_FADE_SECONDS = 0.5

/** What is on air now, told by AnimatePresence to a heading that is leaving. */
type Leaving = { cue: number; seconds: number }

/**
 * The title block of the scene on air. It comes in after its delay, only the first time it
 * shows in that airing; it goes away with its own fade, or with the scene when that changes.
 */
function HeadingLayer({ show, reducedMotion }: { show: ShowState | null; reducedMotion: boolean }) {
  const cue = show?.cue ?? 0
  const [seenCue, setSeenCue] = useState<number | null>(null)
  const visible = show?.mode === 'scene' && show.textVisibility[HEADING_ID] === true
  const heading = visible ? show.live?.heading : null
  const leaving: Leaving = { cue, seconds: fadeSecondsOf(show, reducedMotion) }

  return (
    <AnimatePresence custom={leaving}>
      {heading && (
        <motion.div
          key={cue}
          data-testid="heading"
          className="absolute inset-0"
          variants={headingVariants(heading, cue, seenCue === cue, reducedMotion)}
          initial="hidden"
          animate="shown"
          exit="gone"
          onAnimationComplete={() => setSeenCue(cue)}
        >
          <HeadingText heading={heading} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function headingVariants(
  heading: LiveHeading,
  ownCue: number,
  seen: boolean,
  reducedMotion: boolean,
): Variants {
  const own = reducedMotion
    ? Math.min(heading.fadeSeconds, REDUCED_MOTION_MAX_SECONDS)
    : heading.fadeSeconds
  return {
    hidden: { opacity: 0 },
    shown: {
      opacity: 1,
      transition: { delay: seen ? 0 : heading.delaySeconds, duration: own, ease: 'easeInOut' },
    },
    gone: ({ cue, seconds }: Leaving) => ({
      opacity: 0,
      transition: { duration: cue === ownCue ? own : seconds, ease: 'easeInOut' },
    }),
  }
}

/**
 * The texts over the picture: those of the live scene the GM shows (only while the scene is
 * on air, not during a battle) and the quick text, which follows the screen in any mode.
 */
export function TextOverlayLayer({ show }: { show: ShowState | null }) {
  const reducedMotion = useReducedMotion() ?? false
  const seconds = reducedMotion
    ? Math.min(TEXT_FADE_SECONDS, REDUCED_MOTION_MAX_SECONDS)
    : TEXT_FADE_SECONDS
  const scene = show?.mode === 'scene' ? show.live : null
  const texts = scene ? scene.texts.filter((t) => show?.textVisibility[t.id] === true) : []
  const quick = show?.quickText?.visible && show.quickText.text.trim() ? show.quickText : null
  const fade = { duration: seconds, ease: 'easeInOut' } as const

  return (
    <div className="pointer-events-none absolute inset-0" data-testid="text-overlays">
      <HeadingLayer show={show} reducedMotion={reducedMotion} />
      <AnimatePresence>
        {texts.map((t) => (
          <motion.div
            key={`${show?.cue ?? 0}:${t.id}`}
            data-testid="overlay-text"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={fade}
          >
            <OverlayText
              text={t.text}
              textStyle={t.style}
              position={t.position}
              anchor={t.anchor}
            />
          </motion.div>
        ))}
        {quick && (
          <motion.div
            key="quick"
            data-testid="quick-text"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={fade}
          >
            <OverlayText
              text={quick.text}
              textStyle={quick.style}
              position={QUICK_TEXT_POSITION}
              anchor="center"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
