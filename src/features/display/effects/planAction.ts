import { combatantsOnSide, type BattleState } from '@/domain'
import { planEffect, type Body, type EffectPlan, type StudioEffect } from '@/effects'

import type { ActionEvent } from '../choreography/sequencer'
import { resolveSlots, type Slot } from '../scene/formation'
import { SPRITE_BOX, STEP_FORWARD } from '../scene/spriteBox'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/stageScale'

/** Blows one after the other always leave time to see each of them. */
const SEQUENCE_STAGGER_MS = 400
/** The middle of the body, as a fraction of the sprite's height from the feet. */
const BODY_HEIGHT = 0.45

/** Where someone's feet and body are, for the effects. */
export function bodyIn({ x, y, scale }: Pick<Slot, 'x' | 'y' | 'scale'>): Body {
  return { x, feetY: y, bodyY: y - SPRITE_BOX.height * scale * BODY_HEIGHT }
}

/** Which way someone steps forward: towards the centre of the field. */
export const stepOf = (x: number) => (x < STAGE_WIDTH / 2 ? STEP_FORWARD : -STEP_FORWARD)

/** Lays an effect over those it involves, wherever they are on the stage. */
export function planOnStage(
  effect: StudioEffect,
  actor: Body | null,
  targets: readonly Body[],
  sequence: boolean,
): EffectPlan {
  const steps = effect.clips.some((c) => c.kind === 'motion' && c.move === 'advance')
  return planEffect(
    sequence && effect.staggerMs === 0 ? { ...effect, staggerMs: SEQUENCE_STAGGER_MS } : effect,
    {
      actor: actor && steps ? { ...actor, x: actor.x + stepOf(actor.x) } : actor,
      targets,
      stage: { width: STAGE_WIDTH, height: STAGE_HEIGHT },
    },
  )
}

/** Lays the effect of an action over those on the field. */
export function planAction(
  { actorId, targetIds }: Pick<ActionEvent, 'actorId' | 'targetIds'>,
  effect: StudioEffect,
  battle: BattleState,
): EffectPlan {
  const bodies = new Map<string, Body>()
  for (const side of ['enemy', 'ally'] as const) {
    const combatants = combatantsOnSide(battle, side)
    resolveSlots(combatants, side).forEach((slot, i) => bodies.set(combatants[i]!.id, bodyIn(slot)))
  }
  const middle: Body = { x: STAGE_WIDTH / 2, feetY: STAGE_HEIGHT / 2, bodyY: STAGE_HEIGHT / 2 }
  return planOnStage(
    effect,
    (actorId && bodies.get(actorId)) || null,
    targetIds.map((id) => bodies.get(id) ?? middle),
    new Set(targetIds).size < targetIds.length || effect.multiple,
  )
}
