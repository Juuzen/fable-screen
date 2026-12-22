import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createCombatant,
  createEmptyBattle,
  type BattleEvent,
  type BattleState,
  type EffectRef,
} from '@/domain'
import { ACTION_START_MS, type StudioEffect } from '@/effects'

import { effectOf } from '../effects/effectOf'
import { planAction } from '../effects/planAction'
import type { Stage } from './choreoStore'
import { createSequencer, MAX_BACKLOG } from './sequencer'

const battle = (name: string, orcHp = 30): BattleState => ({
  ...createEmptyBattle(),
  name,
  phase: 'active',
  combatants: [
    createCombatant({ id: 'hero', name: 'Eroe', side: 'ally', maxHp: 40 }),
    { ...createCombatant({ id: 'orc', name: 'Orco', side: 'enemy', maxHp: 30 }), hp: orcHp },
  ],
})

type Opening = Extract<BattleEvent, { type: 'ACTION_PERFORMED' }>
const HIT: BattleEvent = { type: 'DAMAGED', id: 'orc', amount: 12, hp: 18 }
const opening = (patch: Partial<Opening> = {}): Opening => ({
  type: 'ACTION_PERFORMED',
  actorId: 'hero',
  name: 'Fendente',
  effect: 'slash',
  soundAssetId: null,
  targetIds: ['orc'],
  split: { cost: 0, hits: [1] },
  ...patch,
})
const action = (patch: Partial<Opening> = {}): BattleEvent[] => [opening(patch), HIT]

/** Lengths of the built-in "slash", "fire" and no effect, with the movement around them. */
const WHOLE = { slash: 650 + 1180, fire: 1000 + 1180, none: 300 + 1180 }
const IMPACT = { slash: ACTION_START_MS + 293, none: ACTION_START_MS + 150 }

function setup(options: { reduced?: boolean; made?: StudioEffect } = {}) {
  let shown: BattleState | null = battle('start')
  const applied: { name: string; events: BattleEvent[]; orc: number | undefined }[] = []
  const landed: BattleEvent['type'][][] = []
  const heard: string[] = []
  const stages: (Stage | null)[] = []
  const made = new Map(options.made ? [[options.made.id, options.made]] : [])
  const sequencer = createSequencer({
    apply: (state, events) => {
      shown = state
      const orc = state.combatants.find((c) => c.id === 'orc')?.hp
      applied.push({ name: state.name, events, orc })
    },
    shown: () => shown,
    setStage: (stage) => stages.push(stage),
    plan: (a) => planAction(a, effectOf(a.effect, made), battle('field')),
    reducedMotion: () => options.reduced ?? false,
    onLand: (events) => landed.push(events.map((e) => e.type)),
    onSound: (id) => heard.push(id),
  })
  return { sequencer, applied, landed, heard, stages, names: () => applied.map((a) => a.name) }
}

const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms)
}

describe('sequencer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('applies plain updates at once', () => {
    const { sequencer, names, stages } = setup()
    sequencer.enqueue(battle('a'), [{ type: 'HP_SET', id: 'orc', hp: 3 }])
    expect(names()).toEqual(['a'])
    expect(stages).toEqual([])
  })

  it('moves who acts, and shows the new state only when the hit lands', async () => {
    const { sequencer, applied, stages } = setup()
    sequencer.enqueue(battle('after', 18), action())
    await advance(0)
    expect(stages.at(-1)).toMatchObject({ actorId: 'hero', acting: { forward: true } })
    await advance(280)
    expect(stages.at(-1)?.acting).toMatchObject({ forward: true, casting: true })
    await advance(IMPACT.slash - 281)
    expect(applied).toEqual([])
    await advance(1)
    expect(applied).toEqual([{ name: 'after', events: [HIT], orc: 18 }])
    await advance(WHOLE.slash)
    expect(stages.at(-2)?.acting.forward).toBe(false)
    expect(stages.at(-1)).toBeNull()
  })

  it('without a visual effect, or with one that is gone, the hit lands soon', async () => {
    for (const effect of [null, 'custom:gone' as EffectRef]) {
      const { sequencer, applied, stages } = setup()
      sequencer.enqueue(battle('bare'), action({ effect }))
      await advance(IMPACT.none - 1)
      expect(applied).toEqual([])
      expect(stages.at(-1)?.plan.clips).toEqual([])
      await advance(1)
      expect(applied).toHaveLength(1)
    }
  })

  it('a GM action (no actor) skips the moves', async () => {
    const { sequencer, names, stages } = setup()
    sequencer.enqueue(battle('gm'), action({ actorId: null, effect: 'fire', name: 'Trappola' }))
    await advance(500)
    expect(names()).toEqual(['gm'])
    expect(stages.every((s) => !s?.acting.forward)).toBe(true)
  })

  it('a GM action with neither name nor effect is applied at once', () => {
    const { sequencer, applied, stages } = setup()
    sequencer.enqueue(battle('quick'), action({ actorId: null, effect: null, name: '' }))
    expect(applied.map((a) => a.events)).toEqual([[HIT]])
    expect(stages).toEqual([])
  })

  it('lands the blows of a sequence one by one, and the KO at the end', async () => {
    const { sequencer, applied, stages, landed } = setup()
    const blow = (hp: number): BattleEvent => ({ type: 'DAMAGED', id: 'orc', amount: 15, hp })
    sequencer.enqueue(battle('end', 0), [
      opening({ targetIds: ['orc', 'orc'], split: { cost: 0, hits: [1, 1] } }),
      blow(15),
      blow(0),
      { type: 'KNOCKED_OUT', id: 'orc' },
    ])
    await advance(IMPACT.slash)
    expect(applied.map((a) => a.orc)).toEqual([15])
    await advance(400)
    expect(applied.map((a) => a.orc)).toEqual([15, 0])
    expect(stages.at(-1)?.standing.has('orc')).toBe(true)
    await advance(WHOLE.slash)
    expect(applied.at(-1)).toMatchObject({ name: 'end', events: [{ type: 'KNOCKED_OUT' }] })
    expect(landed.at(-1)).toEqual(['KNOCKED_OUT'])
    expect(stages.at(-1)).toBeNull()
  })

  it('shows the MP cost with the first blow', async () => {
    const { sequencer, applied } = setup()
    const cost: BattleEvent = { type: 'MP_SPENT', id: 'hero', amount: 5, mp: 0 }
    sequencer.enqueue(battle('x'), [opening({ split: { cost: 1, hits: [1] } }), cost, HIT])
    await advance(IMPACT.slash)
    expect(applied[0]?.events).toEqual([cost, HIT])
  })

  it("plays the sounds of the effect's timeline, unless the action has its own", async () => {
    const made: StudioEffect = {
      ...effectOf('slash', new Map()),
      id: 'whip',
      clips: [
        { id: 's', kind: 'sound', assetId: 'crack', spot: 'target', startMs: 100, volume: 80 },
      ],
    }
    const { sequencer, heard } = setup({ made })
    sequencer.enqueue(battle('a'), action({ effect: 'custom:whip' }))
    await advance(3000)
    expect(heard).toEqual(['crack'])
    sequencer.enqueue(battle('b'), action({ effect: 'custom:whip', soundAssetId: 'own' }))
    await advance(3000)
    expect(heard).toEqual(['crack'])
  })

  it('keeps updates that arrive during a sequence in order, after it', async () => {
    const { sequencer, names } = setup()
    sequencer.enqueue(battle('action'), action())
    sequencer.enqueue(battle('later'), [])
    await advance(WHOLE.slash - 1)
    expect(names()).toEqual(['action'])
    await advance(1)
    expect(names()).toEqual(['action', 'later'])
  })

  it('skips sequences to catch up when too many updates are waiting', async () => {
    const { sequencer, names, stages } = setup()
    sequencer.enqueue(battle('playing'), action())
    for (let i = 0; i <= MAX_BACKLOG; i++) sequencer.enqueue(battle(`burst ${i}`), action())
    // When "playing" ends, 4 updates wait: the first is applied at once to catch up…
    await advance(WHOLE.slash)
    expect(names()).toEqual(['playing', 'burst 0'])
    // …then the backlog is short again and the others are played normally.
    await advance(WHOLE.slash * 3)
    expect(names()).toEqual(['playing', 'burst 0', 'burst 1', 'burst 2', 'burst 3'])
    expect(new Set(stages.filter(Boolean).map((s) => s!.runId)).size).toBe(4)
  })

  it('applies actions at once when the OS asks to reduce motion', () => {
    const { sequencer, applied, stages } = setup({ reduced: true })
    sequencer.enqueue(battle('now'), action())
    expect(applied.map((a) => a.events)).toEqual([[HIT]])
    expect(stages).toEqual([])
  })

  it('on dispose shows the latest state and stops the sequence', async () => {
    const { sequencer, names, stages } = setup()
    sequencer.enqueue(battle('action'), action())
    sequencer.enqueue(battle('latest'), [])
    await advance(280)
    sequencer.dispose()
    expect(names()).toEqual(['latest'])
    expect(stages.at(-1)).toBeNull()
    await advance(WHOLE.slash)
    expect(names()).toEqual(['latest']) // nothing after dispose
  })

  it('reports each update as it lands, with its opening event, for the sounds', async () => {
    const { sequencer, landed } = setup()
    sequencer.enqueue(battle('a'), [{ type: 'BATTLE_STARTED' }])
    expect(landed).toEqual([['BATTLE_STARTED']])
    sequencer.enqueue(battle('b'), action())
    await advance(IMPACT.slash)
    expect(landed.at(-1)).toEqual(['ACTION_PERFORMED', 'DAMAGED'])
  })
})
