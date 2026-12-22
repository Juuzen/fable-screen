import { create } from 'zustand'

import { isInCrisis, isKnockedOut, type Combatant, type CombatantId } from '@/domain'
import type { EffectClock, EffectPlan } from '@/effects'

/** What who acts is doing right now. */
export type Acting = {
  /** Out of the ranks, towards the foe. */
  forward: boolean
  casting: boolean
  /** How long the step in progress takes, in ms. */
  stepMs: number
}

/** The action currently being played on the Display, if any. */
export type Stage = {
  /** Increases with every sequence, so effects remount even for identical actions. */
  runId: number
  /** null = the GM acts: nobody steps forward. */
  actorId: CombatantId | null
  name: string
  plan: EffectPlan
  clock: EffectClock
  acting: Acting
  /** Who will fall at the end of a sequence of blows: until then they are shown standing. */
  standing: ReadonlySet<CombatantId>
}

type ChoreoState = { stage: Stage | null; setStage: (stage: Stage | null) => void }

export const useChoreoStore = create<ChoreoState>()((set) => ({
  stage: null,
  setStage: (stage) => set({ stage }),
}))

/** How a combatant is shown: fallen only after the last blow of a sequence, in Crisis till then. */
export function useCondition(c: Pick<Combatant, 'id' | 'hp' | 'maxHp'>): 'ok' | 'crisis' | 'ko' {
  const standing = useChoreoStore((s) => s.stage?.standing.has(c.id) ?? false)
  if (isKnockedOut(c)) return standing ? 'crisis' : 'ko'
  return isInCrisis(c) ? 'crisis' : 'ok'
}
