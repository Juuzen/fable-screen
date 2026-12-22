import type { EffectModule } from './pixelfx/core/index.js'

type Loader = () => Promise<EffectModule>

// One chunk per effect, loaded the first time it is shown.
const byName = (files: Record<string, Loader>): ReadonlyMap<string, Loader> =>
  new Map(
    Object.entries(files).map(([path, load]) => [path.replace(/^.*\/|\.js$/g, ''), load] as const),
  )

const ambience = byName(
  import.meta.glob<EffectModule>(['./pixelfx/fx/ambience/*.js', '!**/_lib.js']),
)
const transitions = byName(
  import.meta.glob<EffectModule>(['./pixelfx/fx/transitions/*.js', '!**/_lib.js']),
)

// Effects that go on a timeline, by category and name (`fire/meteor`).
const actions: ReadonlyMap<string, Loader> = new Map(
  Object.entries(
    import.meta.glob<EffectModule>([
      './pixelfx/fx/*/*.js',
      '!**/_lib.js',
      '!**/ambience/*.js',
      '!**/transitions/*.js',
    ]),
  ).map(([path, load]) => [path.replace(/^.*\/fx\/|\.js$/g, ''), load] as const),
)

export const actionLoader = (id: string): Loader | undefined => actions.get(id)
/** Looping effects as big as the screen; undefined for a name that is not one. */
export const ambienceLoader = (name: string): Loader | undefined => ambience.get(name)
/** Effects that cover the screen, then open it again on something else. */
export const transitionLoader = (name: string): Loader | undefined => transitions.get(name)

/**
 * Seconds from the start of a transition to the moment the screen is all covered, whatever its
 * seed (measured): that is when what is behind it changes.
 */
export const TRANSITION_COVERED_AT: Readonly<Record<string, number>> = {
  blinds: 0.88,
  'burn-away': 1.48,
  'crt-off': 0.81,
  'diamond-wipe': 0.98,
  'glitch-wipe': 0.91,
  iris: 1.1,
  'pixel-dissolve': 1.01,
  'shatter-wipe': 1.32,
  'slash-wipe': 0.76,
  'star-iris': 1.08,
}
