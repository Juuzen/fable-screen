import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { useAsset } from '@/app/assets/assetResolver'
import { ambientAssetId, ambientName, type SceneEffect } from '@/domain'
import { AmbientEffect } from '@/effects'

import { BackgroundMedia } from '../scene/BackgroundMedia'

/** A change of opacity on an effect already on. */
const OPACITY_SECONDS = 0.3

/** The GM's own effect: a looping video with transparency. */
function VideoEffect({ assetId }: { assetId: string }) {
  const asset = useAsset(assetId)
  return asset?.kind === 'video' ? <BackgroundMedia asset={asset} /> : null
}

/** When and how long effects come and go: together with the picture, or on their own. */
export type AmbienceTiming = { seconds: number; delay: number }

function EffectOnAir({
  effect: { effect, opacity },
  timing,
}: {
  effect: SceneEffect
  timing: AmbienceTiming
}) {
  const [entered, setEntered] = useState(false)
  const name = ambientName(effect)
  const assetId = ambientAssetId(effect)
  return (
    <motion.div
      data-testid={`effect-${effect}`}
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: opacity / 100 }}
      exit="gone"
      variants={{
        gone: ({ seconds, delay }: AmbienceTiming) => ({
          opacity: 0,
          transition: { duration: seconds, delay, ease: 'linear' },
        }),
      }}
      transition={
        entered
          ? { duration: OPACITY_SECONDS }
          : { duration: timing.seconds, delay: timing.delay, ease: 'linear' }
      }
      onAnimationComplete={() => setEntered(true)}
    >
      {name && <AmbientEffect name={name} />}
      {assetId && <VideoEffect assetId={assetId} />}
    </motion.div>
  )
}

/**
 * Rain, fog, embers… over the picture. It lives above the crossfade between scenes: an effect
 * that both have goes on without a break.
 */
export function AmbienceLayer({
  effects,
  timing,
}: {
  effects: readonly SceneEffect[]
  timing: AmbienceTiming
}) {
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="ambience">
      <AnimatePresence custom={timing} initial={false}>
        {effects.map((e) => (
          <EffectOnAir key={e.effect} effect={e} timing={timing} />
        ))}
      </AnimatePresence>
    </div>
  )
}
