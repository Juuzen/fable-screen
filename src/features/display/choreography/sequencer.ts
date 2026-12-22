import type { BattleEvent, BattleState } from '@/domain'
import type { EffectPlan } from '@/effects'

import type { Acting, Stage } from './choreoStore'
import { patchBattle } from './patchBattle'

/** With more updates than this waiting, sequences are skipped to catch up with the Master. */
export const MAX_BACKLOG = 3
const STILL: Acting = { forward: false, casting: false, stepMs: 280 }

export type ActionEvent = Extract<BattleEvent, { type: 'ACTION_PERFORMED' }>

type Options = {
  /** Shows a state and plays its quick effects (numbers, shake…). */
  apply: (state: BattleState, events: BattleEvent[]) => void
  /** What is on the screen now. */
  shown: () => BattleState | null
  /** Publishes the action being played (null = none). */
  setStage: (stage: Stage | null) => void
  /** Everything the action's effect does, laid over those on the field. */
  plan: (action: ActionEvent) => EffectPlan
  /** True when animations should be skipped (OS "reduce motion"). */
  reducedMotion?: () => boolean
  /**
   * Something has landed, with its events (the first time with the opening ACTION_PERFORMED):
   * the moment to play its sounds.
   */
  onLand?: (events: BattleEvent[]) => void
  /** A sound on the effect's own timeline. */
  onSound?: (assetId: string, volume: number) => void
  wait?: (ms: number) => Promise<void>
  now?: () => number
}

export type Sequencer = {
  /** Queues an update from the Master. Updates are always shown in arrival order. */
  enqueue: (state: BattleState, events: BattleEvent[]) => void
  /** Stops playing; anything still queued is applied at once (nothing is lost). */
  dispose: () => void
}

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** The events of an action, shared out: what lands on each target, and what is left for the end. */
export function shareOut(action: ActionEvent, events: readonly BattleEvent[]) {
  let from = action.split.cost
  const hits = action.split.hits.map((count) => events.slice(from, (from += count)))
  // The cost shows with the first blow: before it, nothing has happened yet.
  if (hits[0]) hits[0] = [...events.slice(0, action.split.cost), ...hits[0]]
  return { hits, aftermath: events.slice(from) }
}

/**
 * The Display's director. Plain updates are shown at once; an update that starts with
 * ACTION_PERFORMED is played on the timeline of its effect: who acts moves, sounds are heard,
 * and bars and nameplates change when each blow lands. Updates arriving meanwhile wait their
 * turn, so the order is never mixed up.
 */
export function createSequencer({
  apply,
  shown,
  setStage,
  plan: planOf,
  reducedMotion = () => false,
  onLand = () => {},
  onSound = () => {},
  wait = defaultWait,
  now = () => performance.now(),
}: Options): Sequencer {
  const queue: { state: BattleState; events: BattleEvent[] }[] = []
  let running = false
  let disposed = false
  let runId = 0

  const play = async (action: ActionEvent, state: BattleState, events: BattleEvent[]) => {
    const plan = planOf(action)
    const { hits, aftermath } = shareOut(action, events)
    const start = now()
    let stage: Stage = {
      runId: ++runId,
      actorId: action.actorId,
      name: action.name,
      plan,
      clock: { now: () => now() - start },
      acting: STILL,
      standing: new Set(aftermath.flatMap((e) => (e.type === 'KNOCKED_OUT' ? [e.id] : []))),
    }
    const act = (acting: Partial<Acting>) => {
      stage = { ...stage, acting: { ...stage.acting, ...acting } }
      setStage(stage)
    }

    const ticks: { atMs: number; run: () => void }[] = []
    for (const { move, startMs, durationMs } of plan.moves) {
      if (move === 'cast') {
        ticks.push({ atMs: startMs, run: () => act({ casting: true }) })
        ticks.push({ atMs: startMs + durationMs, run: () => act({ casting: false }) })
      } else {
        const forward = move === 'advance'
        ticks.push({ atMs: startMs, run: () => act({ forward, stepMs: durationMs }) })
      }
    }
    for (const { atMs, assetId, volume } of plan.sounds) {
      // The action's own sound takes the place of the effect's.
      if (!action.soundAssetId) ticks.push({ atMs, run: () => onSound(assetId, volume) })
    }
    // Blows that land together land as one.
    const moments = [...new Set(plan.impacts)].sort((a, b) => a - b)
    moments.forEach((atMs, n) => {
      const landing = hits.filter((_, i) => plan.impacts[i] === atMs).flat()
      const last = n === moments.length - 1
      ticks.push({
        atMs,
        run: () => {
          // The last blow brings the real state, unless something is left for the end.
          const before = shown()
          const next =
            last && aftermath.length === 0 ? state : patchBattle(before ?? state, landing)
          apply(next, landing)
          onLand([action, ...landing])
        },
      })
    })
    ticks.push({
      atMs: plan.totalMs,
      run: () => {
        if (aftermath.length === 0) return
        apply(state, aftermath)
        onLand(aftermath)
      },
    })
    ticks.sort((a, b) => a.atMs - b.atMs)

    setStage(stage)
    let elapsed = 0
    for (const { atMs, run } of ticks) {
      if (atMs > elapsed) {
        await wait(atMs - elapsed)
        elapsed = atMs
        if (disposed) return
      }
      run()
    }
    setStage(null)
  }

  /** A GM action with neither a name nor an effect has nothing to show: just the numbers. */
  const sequenceOf = (events: BattleEvent[]): ActionEvent | null => {
    const opening = events[0]
    if (opening?.type !== 'ACTION_PERFORMED') return null
    const { actorId, effect, name } = opening
    return actorId !== null || effect !== null || name !== '' ? opening : null
  }

  const run = async () => {
    running = true
    while (queue.length > 0) {
      if (disposed) break
      const { state, events } = queue.shift()!
      const action = sequenceOf(events)
      const behind = queue.length >= MAX_BACKLOG
      if (action && !behind && !reducedMotion()) {
        await play(action, state, events.slice(1))
      } else {
        apply(state, events[0]?.type === 'ACTION_PERFORMED' ? events.slice(1) : events)
        onLand(events)
      }
    }
    running = false
  }

  return {
    enqueue(state, events) {
      if (disposed) return
      queue.push({ state, events })
      if (!running) void run()
    },
    dispose() {
      disposed = true
      const last = queue.at(-1)
      if (last) apply(last.state, [])
      queue.length = 0
      setStage(null)
    },
  }
}
