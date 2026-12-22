import { combatantsOnSide, type BattleState } from '@/domain'
import { planEffect, type Body, type EffectPlan, type StudioEffect } from '@/effects'

import type { ActionEvent } from '../choreography/sequencer'
import { resolveSlots } from '../scene/formation'
import { SPRITE_BOX, STEP_FORWARD } from '../scene/spriteBox'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/stageScale'

/** Blows one after the other always leave time to see each of them. */
const SEQUENCE_STAGGER_MS = 400
/** The middle of the body, as a fraction of the sprite's height from the feet. */
const BODY_HEIGHT = 0.45

/** Where everyone on the field is, for the effects. */
export function bodiesOf(battle: BattleState): Map<string, Body> {
  const bodies = new Map<string, Body>()
  for (const side of ['enemy', 'ally'] as const) {
    const combatants = combatantsOnSide(battle, side)
    resolveSlots(combatants, side).forEach(({ x, y, scale }, i) => {
      const bodyY = y - SPRITE_BOX.height * scale * BODY_HEIGHT
      bodies.set(combatants[i]!.id, { x, feetY: y, bodyY })
    })
  }
  return bodies
}

/** Lays the effect of an action over those on the field; whoever left it is skipped. */
export function planAction(
  action: Pick<ActionEvent, 'actorId' | 'targetIds'> & { sequence?: boolean },
  effect: StudioEffect,
  battle: BattleState,
): EffectPlan {
  const bodies = bodiesOf(battle)
  const actor = action.actorId ? (bodies.get(action.actorId) ?? null) : null
  const steps = effect.clips.some((c) => c.kind === 'motion' && c.move === 'advance')
  const acting = actor && {
    ...actor,
    x: actor.x + (steps ? (actor.x < STAGE_WIDTH / 2 ? STEP_FORWARD : -STEP_FORWARD) : 0),
  }
  const middle: Body = { x: STAGE_WIDTH / 2, feetY: STAGE_HEIGHT / 2, bodyY: STAGE_HEIGHT / 2 }
  const repeated = new Set(action.targetIds).size < action.targetIds.length
  const staggerMs =
    (action.sequence || repeated) && effect.staggerMs === 0 ? SEQUENCE_STAGGER_MS : effect.staggerMs
  return planEffect(
    { ...effect, staggerMs },
    {
      actor: acting,
      targets: action.targetIds.map((id) => bodies.get(id) ?? middle),
      stage: { width: STAGE_WIDTH, height: STAGE_HEIGHT },
    },
  )
}
