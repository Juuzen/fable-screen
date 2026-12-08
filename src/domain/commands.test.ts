import { describe, expect, it } from 'vitest'

import type { Action } from './action'
import { battleAbilitiesOf, createEmptyBattle, type BattleState } from './battle'
import { createCombatant } from './combatant'
import { applyCommand, type BattleCommand, type CommandResult } from './commands'
import { projectForPlayers } from './projection'
import { abilityFromAction } from './unit'

function battleWith(): BattleState {
  return {
    ...createEmptyBattle('Test'),
    combatants: [
      createCombatant({ id: 'hero', name: 'Hero', side: 'ally', maxHp: 40 }),
      createCombatant({ id: 'mage', name: 'Mage', side: 'ally', maxHp: 30, maxMp: 40 }),
      createCombatant({ id: 'gob1', name: 'Goblin', side: 'enemy', maxHp: 20 }),
      createCombatant({ id: 'gob2', name: 'Goblin', side: 'enemy', maxHp: 20 }),
    ],
  }
}

function run(state: BattleState, command: BattleCommand) {
  const result: CommandResult = applyCommand(state, command)
  if (!result.ok) throw new Error(`Unexpected failure: ${result.error.message}`)
  return result
}

const hpOf = (s: BattleState, id: string) => s.combatants.find((c) => c.id === id)?.hp

describe('applyCommand', () => {
  it('never mutates the input state', () => {
    const state = battleWith()
    const snapshot = structuredClone(state)
    applyCommand(state, { type: 'DAMAGE', id: 'hero', amount: 10 })
    applyCommand(state, { type: 'SET_STATUS', id: 'hero', status: 'slow', active: true })
    applyCommand(state, { type: 'MOVE_COMBATANT', id: 'mage', toIndex: 0 })
    expect(state).toEqual(snapshot)
  })

  describe('ADD_COMBATANT', () => {
    it('adds with defaults and emits COMBATANT_ADDED', () => {
      const { state, events } = run(createEmptyBattle(), {
        type: 'ADD_COMBATANT',
        combatant: { id: 'x', name: 'Slime', side: 'enemy', maxHp: 12 },
      })
      expect(state.combatants).toHaveLength(1)
      expect(state.combatants[0]?.hp).toBe(12)
      expect(events).toEqual([{ type: 'COMBATANT_ADDED', combatant: state.combatants[0] }])
    })

    it('rejects duplicate ids and invalid data', () => {
      const dup = applyCommand(battleWith(), {
        type: 'ADD_COMBATANT',
        combatant: { id: 'hero', name: 'Clone', side: 'ally', maxHp: 10 },
      })
      expect(dup).toMatchObject({ ok: false, error: { code: 'DUPLICATE_ID' } })

      const bad = applyCommand(createEmptyBattle(), {
        type: 'ADD_COMBATANT',
        combatant: { id: 'x', name: 'Ghost', side: 'enemy', maxHp: 0 },
      })
      expect(bad).toMatchObject({ ok: false, error: { code: 'INVALID_COMBATANT' } })
    })
  })

  describe('DAMAGE', () => {
    it('reduces HP and reports the applied amount', () => {
      const { state, events } = run(battleWith(), { type: 'DAMAGE', id: 'hero', amount: 5 })
      expect(hpOf(state, 'hero')).toBe(35)
      expect(events).toEqual([{ type: 'DAMAGED', id: 'hero', amount: 5, hp: 35 }])
    })

    it('emits CRISIS_ENTERED when crossing half max HP', () => {
      const { events } = run(battleWith(), { type: 'DAMAGE', id: 'hero', amount: 20 })
      expect(events.map((e) => e.type)).toEqual(['DAMAGED', 'CRISIS_ENTERED'])
    })

    it('clamps overkill at 0 and emits KNOCKED_OUT (not Crisis)', () => {
      const { state, events } = run(battleWith(), { type: 'DAMAGE', id: 'gob1', amount: 99 })
      expect(hpOf(state, 'gob1')).toBe(0)
      expect(events).toEqual([
        { type: 'DAMAGED', id: 'gob1', amount: 20, hp: 0 },
        { type: 'KNOCKED_OUT', id: 'gob1' },
      ])
    })

    it('goes from Crisis to KO with CRISIS_EXITED', () => {
      const inCrisis = run(battleWith(), { type: 'SET_HP', id: 'gob1', hp: 5 }).state
      const { events } = run(inCrisis, { type: 'DAMAGE', id: 'gob1', amount: 5 })
      expect(events.map((e) => e.type)).toEqual(['DAMAGED', 'KNOCKED_OUT', 'CRISIS_EXITED'])
    })

    it.each([-1, 2.5, Number.NaN])('rejects invalid amount %s', (amount) => {
      const result = applyCommand(battleWith(), { type: 'DAMAGE', id: 'hero', amount })
      expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_AMOUNT' } })
    })

    it('fails for unknown targets', () => {
      const result = applyCommand(battleWith(), { type: 'DAMAGE', id: 'nobody', amount: 1 })
      expect(result).toMatchObject({ ok: false, error: { code: 'COMBATANT_NOT_FOUND' } })
    })
  })

  describe('HEAL', () => {
    it('clamps overheal at max HP and reports the applied amount', () => {
      const hurt = run(battleWith(), { type: 'DAMAGE', id: 'hero', amount: 3 }).state
      const { state, events } = run(hurt, { type: 'HEAL', id: 'hero', amount: 50 })
      expect(hpOf(state, 'hero')).toBe(40)
      expect(events).toEqual([{ type: 'HEALED', id: 'hero', amount: 3, hp: 40 }])
    })

    it('revives a knocked-out combatant into Crisis', () => {
      const ko = run(battleWith(), { type: 'SET_HP', id: 'hero', hp: 0 }).state
      const { events } = run(ko, { type: 'HEAL', id: 'hero', amount: 1 })
      expect(events.map((e) => e.type)).toEqual(['HEALED', 'REVIVED', 'CRISIS_ENTERED'])
    })
  })

  describe('UPDATE_COMBATANT', () => {
    it('lowering max HP drags HP down and may trigger Crisis', () => {
      const hurt = run(battleWith(), { type: 'SET_HP', id: 'hero', hp: 25 }).state
      const { state, events } = run(hurt, {
        type: 'UPDATE_COMBATANT',
        id: 'hero',
        changes: { maxHp: 60 },
      })
      expect(hpOf(state, 'hero')).toBe(25)
      expect(events.map((e) => e.type)).toEqual(['COMBATANT_UPDATED', 'CRISIS_ENTERED'])

      const lowered = run(state, { type: 'UPDATE_COMBATANT', id: 'hero', changes: { maxHp: 10 } })
      expect(hpOf(lowered.state, 'hero')).toBe(10)
    })
  })

  it('UPDATE_COMBATANT edits current HP/MP in a single step, clamped to the maximums', () => {
    const { state, events } = run(battleWith(), {
      type: 'UPDATE_COMBATANT',
      id: 'mage',
      changes: { name: 'Archmage', maxHp: 36, hp: 10, mp: 99 },
    })
    const mage = state.combatants.find((c) => c.id === 'mage')
    expect(mage).toMatchObject({ name: 'Archmage', maxHp: 36, hp: 10, mp: 40 })
    expect(events.map((e) => e.type)).toEqual(['COMBATANT_UPDATED', 'CRISIS_ENTERED'])
  })

  describe('SET_STATUS', () => {
    it('adds and removes statuses, idempotently', () => {
      const added = run(battleWith(), {
        type: 'SET_STATUS',
        id: 'hero',
        status: 'poisoned',
        active: true,
      })
      expect(added.state.combatants[0]?.statuses).toEqual(['poisoned'])
      expect(added.events).toHaveLength(1)

      const again = run(added.state, {
        type: 'SET_STATUS',
        id: 'hero',
        status: 'poisoned',
        active: true,
      })
      expect(again.events).toEqual([])
      expect(again.state).toBe(added.state)

      const removed = run(added.state, {
        type: 'SET_STATUS',
        id: 'hero',
        status: 'poisoned',
        active: false,
      })
      expect(removed.state.combatants[0]?.statuses).toEqual([])
    })

    it('is purely visual: HP is untouched', () => {
      const { state } = run(battleWith(), {
        type: 'SET_STATUS',
        id: 'hero',
        status: 'weak',
        active: true,
      })
      expect(hpOf(state, 'hero')).toBe(40)
    })
  })

  describe('MOVE_COMBATANT', () => {
    it('reorders within the same side only', () => {
      const { state } = run(battleWith(), { type: 'MOVE_COMBATANT', id: 'gob2', toIndex: 0 })
      expect(state.combatants.map((c) => c.id)).toEqual(['hero', 'mage', 'gob2', 'gob1'])
    })

    it('clamps out-of-range indexes', () => {
      const { state, events } = run(battleWith(), {
        type: 'MOVE_COMBATANT',
        id: 'hero',
        toIndex: 99,
      })
      expect(state.combatants.map((c) => c.id)).toEqual(['mage', 'hero', 'gob1', 'gob2'])
      expect(events).toEqual([{ type: 'COMBATANT_MOVED', id: 'hero', toIndex: 1 }])
    })
  })

  it('REMOVE_COMBATANT removes and emits', () => {
    const { state, events } = run(battleWith(), { type: 'REMOVE_COMBATANT', id: 'mage' })
    expect(state.combatants.map((c) => c.id)).toEqual(['hero', 'gob1', 'gob2'])
    expect(events).toEqual([{ type: 'COMBATANT_REMOVED', id: 'mage' }])
  })

  it('LOAD_BATTLE validates the incoming state', () => {
    const good = run(createEmptyBattle(), { type: 'LOAD_BATTLE', state: battleWith() })
    expect(good.state.combatants).toHaveLength(4)

    const broken = { ...battleWith(), combatants: [...battleWith().combatants] }
    broken.combatants.push(broken.combatants[0]!)
    const bad = applyCommand(createEmptyBattle(), { type: 'LOAD_BATTLE', state: broken })
    expect(bad).toMatchObject({ ok: false, error: { code: 'INVALID_BATTLE' } })
  })

  describe('MP', () => {
    const mpOf = (st: BattleState, id: string) => st.combatants.find((c) => c.id === id)?.mp

    it('spends and restores MP, clamped and without Crisis side effects', () => {
      const spent = run(battleWith(), { type: 'SPEND_MP', id: 'mage', amount: 30 })
      expect(mpOf(spent.state, 'mage')).toBe(10)
      expect(spent.events).toEqual([{ type: 'MP_SPENT', id: 'mage', amount: 30, mp: 10 }])

      const restored = run(spent.state, { type: 'RESTORE_MP', id: 'mage', amount: 99 })
      expect(restored.events).toEqual([{ type: 'MP_RESTORED', id: 'mage', amount: 30, mp: 40 }])
    })

    it('cannot go below zero and SET_MP clamps to the maximum', () => {
      const { state } = run(battleWith(), { type: 'SPEND_MP', id: 'mage', amount: 99 })
      expect(mpOf(state, 'mage')).toBe(0)
      const set = run(state, { type: 'SET_MP', id: 'mage', mp: 500 })
      expect(set.events).toEqual([{ type: 'MP_SET', id: 'mage', mp: 40 }])
    })

    it('lowering max MP drags MP down', () => {
      const { state } = run(battleWith(), {
        type: 'UPDATE_COMBATANT',
        id: 'mage',
        changes: { maxMp: 15 },
      })
      expect(mpOf(state, 'mage')).toBe(15)
    })
  })

  describe('enemy info visibility', () => {
    it('SET_REVEAL_STATS toggles a single combatant, idempotently', () => {
      const shown = run(battleWith(), { type: 'SET_REVEAL_STATS', id: 'gob1', reveal: true })
      expect(shown.state.combatants.find((c) => c.id === 'gob1')?.revealStats).toBe(true)
      expect(shown.events).toEqual([{ type: 'STATS_REVEAL_CHANGED', id: 'gob1', reveal: true }])
      expect(
        run(shown.state, { type: 'SET_REVEAL_STATS', id: 'gob1', reveal: true }).events,
      ).toEqual([])
    })

    it('SET_PRESENTATION merges partial changes', () => {
      const { state, events } = run(battleWith(), {
        type: 'SET_PRESENTATION',
        changes: { enemyPanel: { mode: 'manual', visible: true } },
      })
      expect(state.presentation.enemyPanel).toEqual({
        mode: 'manual',
        visible: true,
        autoHideSeconds: 6,
      })
      expect(events[0]?.type).toBe('PRESENTATION_CHANGED')
    })

    it('SET_PRESENTATION rejects an out-of-range auto-hide delay', () => {
      const result = applyCommand(battleWith(), {
        type: 'SET_PRESENTATION',
        changes: { enemyPanel: { autoHideSeconds: 0 } },
      })
      expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_PRESENTATION' } })
    })
  })

  describe('battle phase', () => {
    it('starts in preparation; START_BATTLE makes it active (idempotent)', () => {
      expect(createEmptyBattle().phase).toBe('preparation')
      const started = run(battleWith(), { type: 'START_BATTLE' })
      expect(started.state.phase).toBe('active')
      expect(started.events).toEqual([{ type: 'BATTLE_STARTED' }])
      expect(run(started.state, { type: 'START_BATTLE' }).events).toEqual([])
    })

    it('END_BATTLE puts the outcome up and keeps the field; END_SCENE goes back to preparation', () => {
      const started = run(battleWith(), { type: 'START_BATTLE' }).state
      const ended = run(started, {
        type: 'END_BATTLE',
        outcome: { kind: 'flee', text: '  Ritirata!  ' },
      })
      expect(ended.state.phase).toBe('ended')
      expect(ended.state.outcome).toEqual({ kind: 'flee', text: 'Ritirata!' })
      expect(ended.state.combatants).toEqual(started.combatants)
      expect(ended.events).toEqual([
        { type: 'BATTLE_ENDED', outcome: { kind: 'flee', text: 'Ritirata!' } },
      ])
      // Not a second start: an ended battle goes on with RESUME_BATTLE.
      expect(run(ended.state, { type: 'START_BATTLE' }).state.phase).toBe('ended')

      const scene = run(ended.state, { type: 'END_SCENE' }).state
      expect(scene.phase).toBe('preparation')
      expect(scene.outcome).toBeNull()
      expect(scene.combatants).toEqual([])
    })

    it('RESUME_BATTLE takes the banner down and goes on fighting', () => {
      const started = run(battleWith(), { type: 'START_BATTLE' }).state
      const ended = run(started, { type: 'END_BATTLE', outcome: { kind: 'victory', text: '' } })
      const resumed = run(ended.state, { type: 'RESUME_BATTLE' })
      expect(resumed.state).toEqual(started)
      expect(resumed.events).toEqual([{ type: 'BATTLE_RESUMED' }])
      expect(applyCommand(started, { type: 'RESUME_BATTLE' })).toMatchObject({
        ok: false,
        error: { code: 'BATTLE_NOT_ENDED' },
      })
    })

    it('ends only a battle in progress, and a custom ending needs its words', () => {
      const end = (text: string) =>
        ({ type: 'END_BATTLE', outcome: { kind: 'custom', text } }) as const
      expect(applyCommand(battleWith(), end('Tregua'))).toMatchObject({
        ok: false,
        error: { code: 'BATTLE_NOT_ACTIVE' },
      })
      const started = run(battleWith(), { type: 'START_BATTLE' }).state
      expect(applyCommand(started, end('   '))).toMatchObject({
        ok: false,
        error: { code: 'INVALID_OUTCOME' },
      })
      expect(applyCommand(started, end('x'.repeat(41)))).toMatchObject({ ok: false })
      expect(run(started, end('Tregua')).state.outcome).toEqual({ kind: 'custom', text: 'Tregua' })
    })
  })

  describe('SYNC_UNIT', () => {
    const fromSheet = (): BattleState => ({
      ...createEmptyBattle(),
      combatants: [
        createCombatant({
          id: 'g1',
          name: 'Goblin 1',
          side: 'enemy',
          maxHp: 20,
          unitId: 'u-gob',
          flipSprite: true,
        }),
        createCombatant({ id: 'g2', name: 'Goblin 2', side: 'enemy', maxHp: 20, unitId: 'u-gob' }),
        createCombatant({ id: 'imp', name: 'Goblin', side: 'enemy', maxHp: 20 }),
      ],
    })
    const sheet = {
      name: 'Orco',
      maxHp: 8,
      maxMp: 5,
      spriteAssetId: 'spr',
      portraitAssetId: null,
    }

    it('updates every copy deployed from the sheet, keeping their number', () => {
      const { state, events } = run(fromSheet(), {
        type: 'SYNC_UNIT',
        unitId: 'u-gob',
        previousName: 'Goblin',
        sheet,
      })
      const [g1, g2, imp] = state.combatants
      expect(g1).toMatchObject({
        name: 'Orco 1',
        maxHp: 8,
        hp: 8,
        maxMp: 5,
        mp: 0,
        spriteAssetId: 'spr',
        flipSprite: true, // mirroring belongs to the scene layout, not to the sheet
      })
      expect(g2).toMatchObject({ name: 'Orco 2', flipSprite: false })
      expect(imp).toMatchObject({ name: 'Goblin', maxHp: 20 }) // not from that sheet
      expect(events.filter((e) => e.type === 'COMBATANT_UPDATED')).toHaveLength(2)
    })

    it('changes nothing when the sheet fields the field uses are the same', () => {
      const before = fromSheet()
      const g1 = before.combatants[0]!
      const result = run(before, {
        type: 'SYNC_UNIT',
        unitId: 'u-gob',
        previousName: 'Goblin',
        sheet: {
          name: 'Goblin',
          maxHp: 20,
          maxMp: 0,
          spriteAssetId: null,
          portraitAssetId: null,
        },
      })
      expect(g1.name).toBe('Goblin 1')
      expect(result.state).toBe(before)
      expect(result.events).toEqual([])
    })

    it('keeps the current PV, clamped to the new maximum, and reports Crisis', () => {
      const hurt = run(fromSheet(), { type: 'SET_HP', id: 'g1', hp: 12 }).state
      const { state, events } = run(hurt, {
        type: 'SYNC_UNIT',
        unitId: 'u-gob',
        previousName: 'Goblin',
        sheet: { ...sheet, maxHp: 30 },
      })
      expect(hpOf(state, 'g1')).toBe(12)
      expect(hpOf(state, 'g2')).toBe(20)
      expect(events).toContainEqual({ type: 'CRISIS_ENTERED', id: 'g1' })
    })
  })

  it('END_SCENE empties the field, clears the scene and resets enemy visibility', () => {
    const prepared = run(battleWith(), {
      type: 'SET_PRESENTATION',
      changes: { revealAllEnemyStats: true, enemyPanel: { visible: true } },
    }).state
    const { state, events } = run(prepared, { type: 'END_SCENE' })
    expect(state.combatants).toEqual([])
    expect(state.name).toBe('')
    expect(state.backgroundAssetId).toBeNull()
    expect(state.presentation.revealAllEnemyStats).toBe(false)
    expect(state.presentation.enemyPanel.visible).toBe(false)
    expect(events).toEqual([{ type: 'SCENE_ENDED', removedIds: ['hero', 'mage', 'gob1', 'gob2'] }])
  })
})

describe('battle abilities (remembered free actions)', () => {
  const action: Action = {
    actorId: 'gob1',
    name: 'Morso',
    effect: 'slash',
    soundAssetId: null,
    mpCost: 0,
    targets: [
      {
        id: 'hero',
        change: { kind: 'damage', amount: 7 },
        addStatuses: ['slow'],
        removeStatuses: [],
      },
      { id: 'mage', change: null, addStatuses: ['weak'], removeStatuses: ['dazed'] },
    ],
  }
  const bite = abilityFromAction(action, 'a1')!

  /** Two goblins from the same sheet, plus one added on the fly. */
  function goblins(): BattleState {
    const state = battleWith()
    return {
      ...state,
      combatants: state.combatants.map((c) =>
        c.side === 'enemy' ? { ...c, unitId: 'u-goblin' } : c,
      ),
    }
  }

  it('turns a free action into an ability: defaults from the targets, numbers as reminders', () => {
    expect(bite).toEqual({
      id: 'a1',
      name: 'Morso',
      effect: 'slash',
      soundAssetId: null,
      kind: 'damage',
      statuses: ['slow', 'weak'],
      mpCostHint: null,
      amountHint: 7,
    })
    expect(abilityFromAction({ ...action, name: '  ' }, 'a2')).toBeNull()
    const spell = abilityFromAction({ ...action, mpCost: 5, targets: [action.targets[1]!] }, 'a3')
    expect(spell).toMatchObject({ kind: null, statuses: ['weak'], mpCostHint: 5, amountHint: null })
  })

  it('is shared by copies of the same sheet and kept apart from others', () => {
    const { state, events } = run(goblins(), {
      type: 'REMEMBER_ABILITY',
      id: 'gob1',
      ability: bite,
    })
    expect(events).toEqual([])
    const [gob1, gob2] = state.combatants.filter((c) => c.side === 'enemy')
    expect(battleAbilitiesOf(state, gob1!)).toEqual([bite])
    expect(battleAbilitiesOf(state, gob2!)).toEqual([bite])
    expect(battleAbilitiesOf(state, state.combatants[0]!)).toEqual([])
    // A combatant with no sheet keeps its own.
    const solo = run(battleWith(), { type: 'REMEMBER_ABILITY', id: 'hero', ability: bite }).state
    expect(Object.keys(solo.battleAbilities)).toEqual(['combatant:hero'])
  })

  it('the same name (case aside) updates the ability in place instead of adding one', () => {
    let state = run(goblins(), { type: 'REMEMBER_ABILITY', id: 'gob1', ability: bite }).state
    const other = { ...bite, id: 'b', name: 'Artiglio' }
    state = run(state, { type: 'REMEMBER_ABILITY', id: 'gob1', ability: other }).state
    const stronger = { ...bite, id: 'c', name: 'MORSO', amountHint: 12 }
    state = run(state, { type: 'REMEMBER_ABILITY', id: 'gob2', ability: stronger }).state
    expect(state.battleAbilities['unit:u-goblin']).toEqual([{ ...stronger, id: 'a1' }, other])
  })

  it('forgets an ability; the list goes away with its last one', () => {
    const remembered = run(goblins(), { type: 'REMEMBER_ABILITY', id: 'gob1', ability: bite }).state
    const forgotten = run(remembered, { type: 'FORGET_ABILITY', id: 'gob2', abilityId: 'a1' }).state
    expect(forgotten.battleAbilities).toEqual({})
    const unknown = run(forgotten, { type: 'FORGET_ABILITY', id: 'gob2', abilityId: 'zz' })
    expect(unknown.state).toBe(forgotten)
  })

  it('rejects unknown combatants and invalid abilities', () => {
    expect(
      applyCommand(battleWith(), { type: 'REMEMBER_ABILITY', id: 'nope', ability: bite }).ok,
    ).toBe(false)
    const bad = applyCommand(battleWith(), {
      type: 'REMEMBER_ABILITY',
      id: 'hero',
      ability: { ...bite, name: '' },
    })
    expect(bad).toMatchObject({ ok: false, error: { code: 'INVALID_ABILITY' } })
  })

  it('lasts for the current battle only: a new scene or the end of the scene clears them', () => {
    const remembered = run(goblins(), { type: 'REMEMBER_ABILITY', id: 'gob1', ability: bite }).state
    expect(run(remembered, { type: 'END_SCENE' }).state.battleAbilities).toEqual({})
    const loaded = run(remembered, {
      type: 'LOAD_SCENE',
      name: 'Altra scena',
      backgroundAssetId: null,
      musicAssetId: null,
      combatants: [{ id: 'g', name: 'Goblin', side: 'enemy', maxHp: 10, unitId: 'u-goblin' }],
    }).state
    expect(loaded.battleAbilities).toEqual({})
  })

  it('stays out of what the players receive', () => {
    const remembered = run(goblins(), { type: 'REMEMBER_ABILITY', id: 'gob1', ability: bite }).state
    expect(projectForPlayers({ ...remembered, phase: 'active' }).battleAbilities).toEqual({})
  })
})
