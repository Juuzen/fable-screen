import { z } from 'zod'

import { SceneEffectsSchema, TransitionSchema } from './ambience'
import { AudioPlanSchema, IntroSchema, MAX_VOLUME, SILENT_PLAN } from './audio'
import { CombatantSchema, type Combatant, type CombatantId, type Side } from './combatant'
import { OutcomeSchema } from './outcome'
import { PictureFadeSchema } from './fades'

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

/** The mixer of the player screen: one volume per channel, and one over all of them. */
export const AudioSettingsSchema = z.object({
  masterVolume: z.int().min(0).max(MAX_VOLUME),
  musicVolume: z.int().min(0).max(MAX_VOLUME),
  ambientVolume: z.int().min(0).max(MAX_VOLUME),
  sfxVolume: z.int().min(0).max(MAX_VOLUME),
  muted: z.boolean(),
})
export type AudioSettings = z.infer<typeof AudioSettingsSchema>

export const createDefaultAudio = (): AudioSettings => ({
  masterVolume: 100,
  musicVolume: 70,
  ambientVolume: 70,
  sfxVolume: 80,
  muted: false,
})

/** GM choices about what the players get to see. Authoritative, so it lives in the state. */
export const PresentationSchema = z.object({
  enemyPanel: EnemyPanelSchema,
  /** Shortcut: reveal HP/MP of every enemy, regardless of each one's flag. */
  revealAllEnemyStats: z.boolean(),
  audio: AudioSettingsSchema,
})
export type Presentation = z.infer<typeof PresentationSchema>

export const BATTLE_PHASES = ['preparation', 'intro', 'active', 'ended'] as const
export const BattlePhaseSchema = z.enum(BATTLE_PHASES)
/**
 * preparation: enemies are being set up and stay hidden from the players. intro: the battle
 * has the screen but its field is empty, until the intro track ends. active: fighting.
 * ended: the battle is over and its banner is up; the screen stays as it is until the GM
 * ends the encounter (back to preparation, and to the scene that was on air).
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
    /** The encounter's music and ambient sounds, heard once the battle takes the screen. */
    audio: AudioPlanSchema,
    /** Played first, if any: the fighters come in when it ends. */
    intro: IntroSchema.nullable().default(null),
    /** The encounter's effects over the field, and how it takes the screen (null: a crossfade). */
    effects: SceneEffectsSchema.default([]),
    transition: TransitionSchema.nullable().default(null),
    /** Crossfade when the battle takes the screen, already resolved; null = the default. */
    fadeSeconds: PictureFadeSchema.nullable(),
    /** How the battle ended: set only in the ended phase. */
    outcome: OutcomeSchema.nullable(),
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
    fadeSeconds: null,
    audio: SILENT_PLAN,
    intro: null,
    effects: [],
    transition: null,
  }
}

export function findCombatant(state: BattleState, id: CombatantId): Combatant | undefined {
  return state.combatants.find((c) => c.id === id)
}

export function combatantsOnSide(state: BattleState, side: Side): Combatant[] {
  return state.combatants.filter((c) => c.side === side)
}

/** Whether the players may see this combatant's exact HP/MP. Allies are always visible. */
export function areStatsRevealed(
  presentation: Pick<Presentation, 'revealAllEnemyStats'>,
  c: Pick<Combatant, 'side' | 'revealStats'>,
): boolean {
  return c.side === 'ally' || presentation.revealAllEnemyStats || c.revealStats
}
