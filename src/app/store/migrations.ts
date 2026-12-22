import { createDefaultAudio, createDefaultPresentation, upgradeAudioPlan } from '@/domain'

/**
 * Upgrades a persisted payload to the current shape. Each step only fills what the
 * previous version lacked; the result is validated by Zod afterwards (see mergePersisted).
 */
export function migratePersistedBattle(persisted: unknown, fromVersion: number): unknown {
  let data = persisted as { battle?: Record<string, unknown> } | undefined
  if (!data?.battle) return data

  if (fromVersion < 2) {
    // v2: MP, portraits, per-enemy stat reveal, presentation settings.
    const battle = data.battle
    const combatants = Array.isArray(battle.combatants) ? battle.combatants : []
    data = {
      ...data,
      battle: {
        ...battle,
        presentation: battle.presentation ?? createDefaultPresentation(),
        combatants: combatants.map((c: Record<string, unknown>) => ({
          maxMp: 0,
          mp: 0,
          portraitAssetId: null,
          revealStats: false,
          ...c,
        })),
      },
    }
  }

  if (fromVersion < 3 && data?.battle) {
    // v3: battle phase. Older saves had their enemies on screen, so they count as active.
    const battle = data.battle
    const combatants = Array.isArray(battle.combatants) ? battle.combatants : []
    const hasEnemies = combatants.some((c: Record<string, unknown>) => c.side === 'enemy')
    data = {
      ...data,
      battle: { phase: hasEnemies ? 'active' : 'preparation', ...battle },
    }
  }

  if (fromVersion < 5 && data?.battle) {
    // v5: combatants remember the library sheet they came from (none for older saves).
    const battle = data.battle
    const combatants = Array.isArray(battle.combatants) ? battle.combatants : []
    data = {
      ...data,
      battle: {
        ...battle,
        combatants: combatants.map((c: Record<string, unknown>) => ({ unitId: null, ...c })),
      },
    }
  }

  if (fromVersion < 6 && data?.battle) {
    // v6: music, volumes and mute.
    const battle = data.battle
    const presentation = (battle.presentation ?? createDefaultPresentation()) as Record<
      string,
      unknown
    >
    data = {
      ...data,
      battle: { ...battle, presentation: { audio: createDefaultAudio(), ...presentation } },
    }
  }

  if (fromVersion < 7 && data?.battle) {
    // v7: scene layout (position, size, rotation, depth). Older combatants use the formation.
    const battle = data.battle
    const combatants = Array.isArray(battle.combatants) ? battle.combatants : []
    data = {
      ...data,
      battle: {
        ...battle,
        combatants: combatants.map((c: Record<string, unknown>) => ({
          placement: null,
          depth: null,
          ...c,
        })),
      },
    }
  }

  if (fromVersion < 8 && data?.battle) {
    // v8: how a battle ended (the ended phase is new, so older saves have no outcome).
    data = { ...data, battle: { outcome: null, ...data.battle } }
  }

  // v9 belongs to feat/phase-17-side-hud (abilities remembered during a battle).

  if (fromVersion < 10 && data?.battle) {
    // v10: the encounter's own fade. The waiting background is gone: its key is dropped by Zod.
    data = { ...data, battle: { fadeSeconds: null, ...data.battle } }
  }

  if (fromVersion < 11 && data?.battle) {
    // v11: the encounter's whole sound instead of one track; four volumes.
    const battle = data.battle
    const presentation = (battle.presentation ?? {}) as Record<string, unknown>
    const { musicAssetId, ...levels } = (presentation.audio ?? {}) as Record<string, unknown>
    data = {
      ...data,
      battle: {
        ...battle,
        audio: upgradeAudioPlan(musicAssetId, undefined),
        presentation: { ...presentation, audio: { ...createDefaultAudio(), ...levels } },
      },
    }
  }

  return data
}
