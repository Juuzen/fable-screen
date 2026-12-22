import type { Action, ActionKind, ActionTarget, Combatant, CombatantId, StatusId } from '@/domain'
import { parseWholeNumber } from '@/shared/lib/numbers'

import type { HitDraft, TargetDraft } from './actionDraft'

export type ActionProblem =
  /** No target checked. */
  | 'chooseTargets'
  /** A checked target has neither an amount nor a status. */
  | 'emptyTarget'
  /** A blow of a sequence has no target. */
  | 'chooseHits'
  /** An amount or the MP cost is not a whole number. */
  | 'badNumber'
  | 'notEnoughMp'

type Draft = {
  selectedId: CombatantId | ''
  name: string
  effect: Action['effect']
  soundAssetId: string | null
  mpCost: string
  targets: Record<CombatantId, TargetDraft>
  hits: HitDraft[]
  sameAmount: boolean
  defaults: { kind: ActionKind; add: StatusId[] }
}

export type BuiltAction =
  { action: Action; problem: null } | { action: null; problem: ActionProblem }

/** Turns the composer's draft into a valid Action, or says what is missing. Pure. */
export function buildAction(draft: Draft, all: readonly Combatant[]): BuiltAction {
  const actor = draft.selectedId ? all.find((c) => c.id === draft.selectedId) : undefined

  const sequence = draft.hits.length > 0
  const outcome = sequence ? hitTargets(draft, all) : checkedTargets(draft, all)
  if (typeof outcome === 'string') return { action: null, problem: outcome }

  // The MP cost field only exists for actors with MP: whatever is left in it must not count.
  const typed = draft.mpCost.trim()
  const mpCost = !actor || actor.maxMp === 0 || typed === '' ? 0 : parseWholeNumber(typed)
  if (mpCost === null) return { action: null, problem: 'badNumber' }
  if (actor && mpCost > actor.mp) return { action: null, problem: 'notEnoughMp' }

  return {
    problem: null,
    action: {
      actorId: actor?.id ?? null,
      name: draft.name.trim(),
      effect: draft.effect,
      soundAssetId: draft.soundAssetId,
      mpCost,
      targets: outcome,
      ...(sequence && { sequence }),
    },
  }
}

/** Blow by blow, in order. Statuses go with the last blow each target takes: they come at the end. */
function hitTargets(draft: Draft, all: readonly Combatant[]): ActionTarget[] | ActionProblem {
  const targets: ActionTarget[] = []
  for (const [i, { targetId, amount: own }] of draft.hits.entries()) {
    if (!all.some((c) => c.id === targetId)) return 'chooseHits'
    const typed = (draft.sameAmount ? (draft.hits[0]?.amount ?? '') : own).trim()
    const amount = typed === '' ? null : parseWholeNumber(typed)
    if (typed !== '' && amount === null) return 'badNumber'
    const last = !draft.hits.slice(i + 1).some((h) => h.targetId === targetId)
    const change = amount === null ? null : { kind: draft.defaults.kind, amount }
    const addStatuses = last ? draft.defaults.add : []
    if (!change && addStatuses.length === 0) return 'emptyTarget'
    targets.push({ id: targetId, change, addStatuses, removeStatuses: [] })
  }
  return targets
}

function checkedTargets(draft: Draft, all: readonly Combatant[]): ActionTarget[] | ActionProblem {
  const targets: ActionTarget[] = []
  // Removed combatants are ignored; the order follows the field.
  for (const c of all) {
    const t = draft.targets[c.id]
    if (!t) continue
    const amount = t.amount.trim() === '' ? null : parseWholeNumber(t.amount)
    if (t.amount.trim() !== '' && amount === null) return 'badNumber'
    const change = amount === null ? null : { kind: t.kind, amount }
    if (!change && t.add.length + t.remove.length === 0) {
      return 'emptyTarget'
    }
    targets.push({ id: c.id, change, addStatuses: t.add, removeStatuses: t.remove })
  }
  return targets.length === 0 ? 'chooseTargets' : targets
}
