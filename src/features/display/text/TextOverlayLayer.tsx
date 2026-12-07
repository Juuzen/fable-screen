import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

import type { ShowState } from '@/domain'

import { REDUCED_MOTION_MAX_SECONDS } from '../program/program'
import { OverlayText } from './OverlayText'
import { QUICK_TEXT_POSITION } from './textBox'

/** Texts fade in and out over this time. */
export const TEXT_FADE_SECONDS = 0.5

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
