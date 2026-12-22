import type { AssetId, OutcomeMusic, SoundSettings } from './asset'
import type { BattleState } from './battle'
import { isBuiltinEffect, type EffectRef } from './effect'
import type { BattleEvent } from './events'

/**
 * What the Display plays when something lands. An action sounds like its own sound; else like
 * its effect, which may bring sounds of its own on its timeline (`hasOwnSounds`: nothing to add
 * then) or have one assigned to it, for the built-in ones; else the default hit or heal sound.
 * A quick change (e.g. "-10 PV" from the field card) gets the default ones. A KO always adds
 * its sound, the start of the battle its own. Pure.
 */
export function soundCues(
  events: readonly BattleEvent[],
  settings: SoundSettings,
  hasOwnSounds: (effect: EffectRef) => boolean = () => false,
): AssetId[] {
  const cues: AssetId[] = []
  const push = (id: AssetId | null) => {
    if (id && !cues.includes(id)) cues.push(id)
  }

  if (events.some((e) => e.type === 'BATTLE_STARTED')) push(settings.system.battleStart)

  const opening = events[0]?.type === 'ACTION_PERFORMED' ? events[0] : null
  const effect = opening?.effect ?? null
  const assigned = effect && isBuiltinEffect(effect) ? settings.effects[effect] : null
  const own = opening?.soundAssetId ?? assigned
  // The effect is already heard; the action's own sound would replace it.
  const heard = own === null && effect !== null && hasOwnSounds(effect)
  // MP damage is a hit only inside an action, on someone other than the actor (whose MP
  // went on the cost). A quick "spend MP" from the field card is just bookkeeping.
  const isHit = (e: BattleEvent) =>
    e.type === 'DAMAGED' || (e.type === 'MP_SPENT' && opening !== null && e.id !== opening.actorId)
  const isHeal = (e: BattleEvent) => e.type === 'HEALED' || e.type === 'MP_RESTORED'
  if (own) push(own)
  else if (heard) {
    // nothing to add
  } else if (events.some(isHit)) push(settings.system.hit)
  else if (events.some(isHeal)) push(settings.system.heal)
  if (events.some((e) => e.type === 'KNOCKED_OUT')) push(settings.system.ko)

  return cues
}

/** The music of an ending: victory and defeat may have theirs; the others are silent. */
export function outcomeMusic(
  battle: Pick<BattleState, 'outcome'>,
  settings: SoundSettings,
): OutcomeMusic | null {
  const kind = battle.outcome?.kind
  return kind === 'victory' || kind === 'defeat' ? settings.outcomes[kind] : null
}
