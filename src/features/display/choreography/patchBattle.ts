import type { BattleEvent, BattleState, Combatant } from '@/domain'

/** What an event says a combatant looks like after it. */
function patched(c: Combatant, event: BattleEvent): Combatant {
  switch (event.type) {
    case 'DAMAGED':
    case 'HEALED':
    case 'HP_SET':
      return { ...c, hp: event.hp }
    case 'MP_SPENT':
    case 'MP_RESTORED':
    case 'MP_SET':
      return { ...c, mp: event.mp }
    case 'STATUS_CHANGED':
      return {
        ...c,
        statuses: event.active
          ? [...c.statuses, event.status]
          : c.statuses.filter((s) => s !== event.status),
      }
    default:
      return c
  }
}

/**
 * The battle as it looks halfway through an action, when only some of its blows have landed.
 * No rules here: the events already say the values. The real state follows at the end.
 */
export function patchBattle(battle: BattleState, events: readonly BattleEvent[]): BattleState {
  return {
    ...battle,
    combatants: battle.combatants.map((c) =>
      events.reduce((next, e) => ('id' in e && e.id === c.id ? patched(next, e) : next), c),
    ),
  }
}
