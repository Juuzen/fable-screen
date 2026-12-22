// Public API of the effects module. It knows nothing of the game: no domain, no store, no library.
export { actionLoader, ambienceLoader, TRANSITION_COVERED_AT, transitionLoader } from './catalog'
export { addClip, clampTime, clipFor, newEffect, roundTime, TIME_STEP_MS } from './core/compose'
export { READY_EFFECTS, readyEffect, type ReadyEffectId } from './core/ready'
export { mapEffectAssets } from './core/assets'
export { upgradeVideoEffect } from './core/legacy'
export {
  ACTION_START_MS,
  CLIP_SPOTS,
  ClipSourceSchema,
  createVisualClip,
  DEFAULT_MOTION,
  defaultMotion,
  DRAWINGS,
  EFFECT_TYPES,
  FIELD_CLIPS,
  isPerTarget,
  MAX_CLIP_SCALE,
  MAX_CLIPS,
  MAX_EFFECT_MS,
  MIN_CLIP_MS,
  MIN_CLIP_SCALE,
  MOVES,
  parseSource,
  simpleEffect,
  StudioEffectSchema,
  type Clip,
  type ClipSource,
  type ClipSpot,
  type EffectType,
  type MotionClip,
  type SoundClip,
  type StudioEffect,
  type VisualClip,
} from './core/model'
export { PIXEL_CATEGORIES, PIXEL_EFFECTS, pixelEffect, type PixelEffect } from './core/pixelEffects'
export { planEffect, shakeAt, stanceAt, type Body, type EffectPlan } from './core/plan'
export { AmbientEffect } from './render/AmbientEffect'
export { EffectPlayer, type EffectClock } from './render/EffectPlayer'
export { EffectsFpsContext, FULL_FPS } from './render/effectsFps'
export { TransitionEffect } from './render/TransitionEffect'
