import { z } from 'zod'

import { CombatantSchema, type Combatant, type CombatantId, type Side } from './combatant'
import { OutcomeSchema } from './outcome'
import { AbilitySchema, type Ability } from './unit'

export const ENEMY_PANEL_MODES = ['manual', 'auto'] as const
export const MIN_AUTO_HIDE_SECONDS = 1
export const MAX_AUTO_HIDE_SECONDS = 120

/** How the Display shows the enemy info window. */
export const EnemyPanelSchema = z.object({
  /** manual: shown while `visible`; auto: pops up on enemy changes, hides after a delay. */
  mode: z.enum(ENEMY_PANEL_MODES),
  visible: z.boolean(),
  autoHideSeconds: z.int().min(MIN_AUTO_HIDE_SECONDS).max(MAX_AUTO_HIDE_SECONDS),
})
export type EnemyPanel = z.infer<typeof EnemyPanelSchema>

export const MAX_VOLUME = 100

/** What the Display plays. Music only runs while the battle is active. */
export const AudioSettingsSchema = z.object({
  /** Current track (the scene's, or changed live); null = silence. */
  musicAssetId: z.string().min(1).nullable(),
  musicVolume: z.int().min(0).max(MAX_VOLUME),
  sfxVolume: z.int().min(0).max(MAX_VOLUME),
  muted: z.boolean(),
})
export type AudioSettings = z.infer<typeof AudioSettingsSchema>

export const createDefaultAudio = (): AudioSettings => ({
  musicAssetId: null,
  musicVolume: 70,
  sfxVolume: 80,
  muted: false,
})

/** GM choices about what the players get to see. Authoritative, so it lives in the state. */
export const PresentationSchema = z.object({
  enemyPanel: EnemyPanelSchema,
  /** Shortcut: reveal HP/MP of every enemy, regardless of each one's flag. */
  revealAllEnemyStats: z.boolean(),
  /** Background of the waiting screen shown during preparation; null = built-in artwork. */
  waitingBackgroundAssetId: z.string().min(1).nullable(),
  audio: AudioSettingsSchema,
})
export type Presentation = z.infer<typeof PresentationSchema>

export const BATTLE_PHASES = ['preparation', 'active', 'ended'] as const
export const BattlePhaseSchema = z.enum(BATTLE_PHASES)
/**
 * preparation: enemies are being set up and stay hidden from the players. active: fighting.
 * ended: the battle is over and its banner is up; the screen stays as it is until the GM
 * ends the scene (back to preparation and the waiting screen).
 */
export type BattlePhase = z.infer<typeof BattlePhaseSchema>

export const BattleStateSchema = z
  .object({
    name: z.string(),
    phase: BattlePhaseSchema,
    /** Reference to an asset in the local asset library (phase 7); null = default backdrop. */
    backgroundAssetId: z.string().min(1).nullable(),
    /** Display order: array order within each side. */
    combatants: z.array(CombatantSchema),
    presentation: PresentationSchema,
    /** How the battle ended: set only in the ended phase. */
    outcome: OutcomeSchema.nullable(),
    /**
     * Free actions used in this battle, kept as abilities by sheet (see `abilityOwnerKey`) so
     * the GM can repeat them. GM-only, and gone with the scene: never written to the library.
     */
    battleAbilities: z.record(z.string(), z.array(AbilitySchema)).default({}),
  })
  .refine((b) => (b.phase === 'ended') === (b.outcome !== null), {
    message: 'an outcome goes with the ended phase, and only with it',
    path: ['outcome'],
  })
  .refine((b) => new Set(b.combatants.map((c) => c.id)).size === b.combatants.length, {
    message: 'combatant ids must be unique',
    path: ['combatants'],
  })

export type BattleState = z.infer<typeof BattleStateSchema>

export function createDefaultPresentation(): Presentation {
  return {
    enemyPanel: { mode: 'auto', visible: false, autoHideSeconds: 6 },
    revealAllEnemyStats: false,
    waitingBackgroundAssetId: null,
    audio: createDefaultAudio(),
  }
}

export function createEmptyBattle(name = ''): BattleState {
  return {
    name,
    phase: 'preparation',
    backgroundAssetId: null,
    combatants: [],
    presentation: createDefaultPresentation(),
    outcome: null,
    battleAbilities: {},
  }
}

export function findCombatant(state: BattleState, id: CombatantId): Combatant | undefined {
  return state.combatants.find((c) => c.id === id)
}

export function combatantsOnSide(state: BattleState, side: Side): Combatant[] {
  return state.combatants.filter((c) => c.side === side)
}

/**
 * Who owns a combatant's battle abilities: its library sheet, so copies of the same enemy share
 * them; a combatant added on the fly owns its own.
 */
export function abilityOwnerKey(c: Pick<Combatant, 'id' | 'unitId'>): string {
  return c.unitId !== null ? `unit:${c.unitId}` : `combatant:${c.id}`
}

const NO_ABILITIES: readonly Ability[] = []

/** The free actions this combatant's sheet has used in the current battle, oldest first. */
export function battleAbilitiesOf(
  state: Pick<BattleState, 'battleAbilities'>,
  c: Pick<Combatant, 'id' | 'unitId'>,
): readonly Ability[] {
  return state.battleAbilities[abilityOwnerKey(c)] ?? NO_ABILITIES
}

/** Whether the players may see this combatant's exact HP/MP. Allies are always visible. */
export function areStatsRevealed(
  presentation: Pick<Presentation, 'revealAllEnemyStats'>,
  c: Pick<Combatant, 'side' | 'revealStats'>,
): boolean {
  return c.side === 'ally' || presentation.revealAllEnemyStats || c.revealStats
}
