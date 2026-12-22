import { addClip, clipFor, newEffect } from './compose'
import {
  ACTION_START_MS,
  type ClipSource,
  type EffectType,
  type FieldClipName,
  type StudioEffect,
  type VisualClip,
} from './model'

/**
 * What a ready effect is made of. The first picture gives the timing; the others start when it
 * lands, the field clips too (a darkening covers the whole effect).
 */
type Recipe = {
  picture: ClipSource
  onHit?: ClipSource
  field?: readonly FieldClipName[]
  /** Several blows, one every so many ms. */
  every?: number
  look?: Partial<Pick<VisualClip, 'scale' | 'durationMs' | 'spot'>>
}

const RECIPES = {
  fire: {
    fireball: { picture: 'px:fire/fireball', onHit: 'px:explosions/small-explosion' },
    'flame-pillar': { picture: 'px:fire/flame-pillar' },
    meteor: { picture: 'px:fire/meteor', field: ['darken', 'shake'] },
  },
  ice: {
    'ice-lance': { picture: 'px:ice/ice-lance', onHit: 'px:ice/ice-shatter' },
    'ice-spikes': { picture: 'px:ice/ice-spikes' },
    'frost-nova': { picture: 'px:ice/frost-nova' },
  },
  earth: {
    'earth-spike': { picture: 'px:nature/earth-spike', field: ['shake'] },
    quake: { picture: 'px:nature/quake', field: ['shake'] },
  },
  air: {
    tornado: { picture: 'px:nature/tornado' },
    'leaf-storm': { picture: 'px:nature/leaf-storm' },
  },
  poison: {
    'poison-cloud': { picture: 'px:nature/poison-cloud', look: { durationMs: 2000 } },
    'acid-splash': { picture: 'px:nature/acid-splash' },
  },
  bolt: {
    'lightning-strike': { picture: 'px:lightning/lightning-strike', field: ['flash'] },
    thunderclap: { picture: 'px:lightning/thunderclap', field: ['shake'] },
    zap: { picture: 'px:lightning/zap-hit' },
  },
  light: {
    smite: { picture: 'px:holy/smite', field: ['flash'] },
    'holy-pillar': { picture: 'px:holy/holy-pillar' },
  },
  dark: {
    'dark-explosion': { picture: 'px:shadow/dark-explosion', field: ['darken'] },
    'grasping-hands': { picture: 'px:shadow/grasping-hands' },
  },
  physical: {
    'sword-slash': { picture: 'px:melee/sword-slash' },
    'heavy-cleave': { picture: 'px:melee/heavy-cleave', field: ['shake'] },
    claws: { picture: 'px:melee/claw-swipe' },
    arrow: { picture: 'px:projectiles/arrow', onHit: 'px:impacts/hit-spark' },
    'slash-flurry': { picture: 'px:melee/sword-slash', every: 350 },
    'arrow-volley': { picture: 'px:projectiles/arrow', onHit: 'px:impacts/hit-spark', every: 300 },
  },
  nonElemental: {
    'mana-burst': { picture: 'px:arcane/mana-burst' },
    'star-fall': { picture: 'px:arcane/star-fall' },
    'energy-bolts': {
      picture: 'px:projectiles/energy-disc',
      onHit: 'px:impacts/hit-spark',
      every: 300,
    },
  },
  heal: {
    heal: { picture: 'px:holy/heal' },
    'healing-bloom': { picture: 'px:nature/healing-bloom' },
  },
} as const satisfies Record<EffectType, Record<string, Recipe>>

type Recipes = typeof RECIPES
export type ReadyEffectId = { [T in keyof Recipes]: keyof Recipes[T] & string }[keyof Recipes]

function make(id: string, type: EffectType, recipe: Recipe): StudioEffect {
  const { picture, onHit, field = [], every = 0, look } = recipe
  const first = { ...clipFor('picture', picture, ACTION_START_MS), ...look }
  let effect = addClip({ ...newEffect(id, id), type, staggerMs: every, multiple: every > 0 }, first)
  if (onHit) {
    const hit = clipFor('hit', onHit, effect.impactMs)
    // Whoever acts steps back while the last smoke clears.
    effect = { ...effect, clips: [...effect.clips, hit] }
  }
  for (const name of field) {
    const clip = clipFor(name, `field:${name}`, effect.impactMs)
    const whole = { startMs: ACTION_START_MS, durationMs: first.durationMs }
    effect = addClip(effect, name === 'darken' ? { ...clip, ...whole } : clip)
  }
  return effect
}

/** Effects that come with the app, at least one for each type. Named in the texts by id. */
export const READY_EFFECTS: readonly (StudioEffect & { id: ReadyEffectId })[] = Object.entries(
  RECIPES,
).flatMap(([type, recipes]) =>
  Object.entries(recipes).map(([id, recipe]) => ({
    ...make(id, type as EffectType, recipe as Recipe),
    id: id as ReadyEffectId,
  })),
)

const byId = new Map<string, StudioEffect>(READY_EFFECTS.map((e) => [e.id, e]))
export const readyEffect = (id: string): StudioEffect | undefined => byId.get(id)
