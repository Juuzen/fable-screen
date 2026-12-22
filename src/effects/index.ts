// Public API of the effects module. It knows nothing of the game: no domain, no store, no library.
export { ambienceLoader, TRANSITION_COVERED_AT, transitionLoader } from './catalog'
export { AmbientEffect } from './render/AmbientEffect'
export { EffectsFpsContext, FULL_FPS } from './render/effectsFps'
export { TransitionEffect } from './render/TransitionEffect'
