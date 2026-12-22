import type { BattleState, Presentation } from './battle'
import type { Combatant, CombatantId } from './combatant'
import type { EffectRef } from './effect'
import type { Outcome } from './outcome'
import type { StatusId } from './status'

/**
 * Facts produced by a command. The Display turns them into choreography
 * (damage numbers, shakes, KO fades…); the Master can use them for a log.
 */
export type BattleEvent =
  | { type: 'COMBATANT_ADDED'; combatant: Combatant }
  | { type: 'COMBATANT_UPDATED'; combatant: Combatant }
  | { type: 'COMBATANT_REMOVED'; id: CombatantId }
  | { type: 'COMBATANT_MOVED'; id: CombatantId; toIndex: number }
  | { type: 'DAMAGED'; id: CombatantId; amount: number; hp: number }
  | { type: 'HEALED'; id: CombatantId; amount: number; hp: number }
  | { type: 'HP_SET'; id: CombatantId; hp: number }
  | { type: 'MP_SPENT'; id: CombatantId; amount: number; mp: number }
  | { type: 'MP_RESTORED'; id: CombatantId; amount: number; mp: number }
  | { type: 'MP_SET'; id: CombatantId; mp: number }
  | { type: 'CRISIS_ENTERED'; id: CombatantId }
  | { type: 'CRISIS_EXITED'; id: CombatantId }
  | { type: 'KNOCKED_OUT'; id: CombatantId }
  | { type: 'REVIVED'; id: CombatantId }
  | { type: 'STATUS_CHANGED'; id: CombatantId; status: StatusId; active: boolean }
  | { type: 'STATS_REVEAL_CHANGED'; id: CombatantId; reveal: boolean }
  | { type: 'PRESENTATION_CHANGED'; presentation: Presentation }
  | { type: 'BACKGROUND_CHANGED'; assetId: string | null }
  | { type: 'BATTLE_RENAMED'; name: string }
  | { type: 'BATTLE_LOADED'; state: BattleState }
  /** The battle takes the screen, its field still empty. */
  | { type: 'INTRO_STARTED' }
  /** The fighters are on the screen. */
  | { type: 'BATTLE_STARTED' }
  /**
   * Opens an action's sequence. The events that follow (MP spent, damage, statuses…) are its
   * outcome: the Display plays the choreography and applies them on impact.
   */
  | {
      type: 'ACTION_PERFORMED'
      /** null = the GM acts: nobody steps forward. */
      actorId: CombatantId | null
      name: string
      /** null = no visual effect, only the impact. */
      effect: EffectRef | null
      soundAssetId: string | null
      /** In order; in a sequence of blows the same one may come up again. */
      targetIds: CombatantId[]
      /**
       * How the events that follow are shared out: first the cost, then what lands on each
       * target, in order; whatever is left comes when it is all over.
       */
      split: { cost: number; hits: number[] }
    }
  | { type: 'BATTLE_ENDED'; outcome: Outcome }
  | { type: 'BATTLE_RESUMED' }
  /** The scene is over: everyone leaves the field and the players see the waiting screen. */
  | { type: 'ENCOUNTER_ENDED'; removedIds: CombatantId[] }

export type BattleEventType = BattleEvent['type']
