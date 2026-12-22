import { z } from 'zod'

import { AssetIdSchema } from './asset'
import { SceneEffectsSchema, TransitionSchema } from './ambience'
import { IntroLinkSchema, NO_AUDIO, SceneAudioSchema } from './audio'
import type { BattleState } from './battle'
import type { NewCombatant, Side } from './combatant'
import { DEFAULT_FRAMING, FramingSchema } from './framing'
import { EMPTY_HEADING, HeadingSchema } from './heading'
import { DepthSchema, SpriteTransformSchema } from './placement'
import { PictureFadeSchema } from './fades'
import { MAX_SCENE_TEXTS, TextOverlaySchema } from './text'
import { combatantFromUnit, numberedNames, UnitIdSchema, type Unit, type UnitId } from './unit'

export const MAX_ENEMY_COPIES = 12

export const SceneEnemySchema = z.object({
  unitId: UnitIdSchema,
  count: z.int().min(1).max(MAX_ENEMY_COPIES),
})
export type SceneEnemy = z.infer<typeof SceneEnemySchema>

/** How one sprite of the scene is laid out. The defaults mean "as the automatic formation". */
export const SceneSpriteSchema = z.object({
  /** null = automatic formation slot. */
  transform: SpriteTransformSchema.nullable(),
  /** null = no manual depth layer. */
  depth: DepthSchema.nullable(),
  flip: z.boolean(),
})
export type SceneSprite = z.infer<typeof SceneSpriteSchema>

export const DEFAULT_SCENE_SPRITE: SceneSprite = { transform: null, depth: null, flip: false }

/**
 * Identifies one sprite of a scene across edits: `party:<unitId>`, or `enemy:<unitId>:<n>`
 * for the n-th copy of an enemy sheet (the same numbering the copies get on the field).
 */
export type LayoutKey = string

export const partyLayoutKey = (unitId: UnitId): LayoutKey => `party:${unitId}`
export const enemyLayoutKey = (unitId: UnitId, copy: number): LayoutKey => `enemy:${unitId}:${copy}`

/** Scene layout: only the sprites the GM touched are stored. */
export const SceneLayoutSchema = z.record(z.string().min(1), SceneSpriteSchema)
export type SceneLayout = z.infer<typeof SceneLayoutSchema>

export const MAX_SCENE_NAME = 60
export const SCENE_KINDS = ['narrative', 'battle'] as const
export type SceneKind = (typeof SCENE_KINDS)[number]

/** What every scene has: where it sits (area and position in it), and its name. */
const sceneBase = {
  id: z.string().min(1),
  /** The area it belongs to; null = none (e.g. an encounter that can happen anywhere). */
  areaId: z.string().min(1).nullable(),
  /** Position inside its area, from 0. */
  order: z.int().min(0),
  name: z.string().trim().min(1).max(MAX_SCENE_NAME),
  updatedAt: z.number(),
}

/**
 * A prepared battle: who fights on both sides, plus name, background and music. When it starts
 * it takes the place of the scene on air.
 */
export const EncounterSchema = z
  .object({
    ...sceneBase,
    kind: z.literal('battle'),
    partyUnitIds: z.array(UnitIdSchema),
    enemies: z.array(SceneEnemySchema),
    /** Asset library reference; null = the default backdrop. */
    backgroundAssetId: z.string().min(1).nullable(),
    audio: SceneAudioSchema,
    /** Heard before the music, while the fighters wait to come in. Older encounters have none. */
    intro: IntroLinkSchema.nullable().default(null),
    /** Rain, fog… over the field. Older encounters have none. */
    effects: SceneEffectsSchema.default([]),
    /** How it takes the screen: `none` = its crossfade; null = the default of the settings. */
    transition: z
      .union([TransitionSchema, z.literal('none')])
      .nullable()
      .default(null),
    /** Per-sprite layout (position, size, rotation, depth, mirroring). Older scenes have none. */
    layout: SceneLayoutSchema.default({}),
    /** Crossfade when it takes the screen; null = the default. */
    fadeSeconds: PictureFadeSchema.nullable().default(null),
  })
  .refine((s) => new Set(s.partyUnitIds).size === s.partyUnitIds.length, {
    message: 'a party member can join only once',
    path: ['partyUnitIds'],
  })
export type Encounter = z.infer<typeof EncounterSchema>

/** The picture of a scene: an image, an animated GIF or a looping video. */
export const SceneMediaSchema = z.object({
  assetId: AssetIdSchema,
  /** Play the video's own sound (through the music channel). Off by default. */
  videoAudio: z.boolean(),
  /** Older scenes have none. */
  framing: FramingSchema.default(DEFAULT_FRAMING),
})
export type SceneMedia = z.infer<typeof SceneMediaSchema>

/** A moment outside battle: a picture on the whole screen, texts over it, its music. */
export const NarrativeSceneSchema = z.object({
  ...sceneBase,
  kind: z.literal('narrative'),
  media: SceneMediaSchema.nullable(),
  /** Title and subtitle. Older scenes have none. */
  heading: HeadingSchema.default(EMPTY_HEADING),
  texts: z
    .array(TextOverlaySchema)
    .max(MAX_SCENE_TEXTS)
    .refine((texts) => new Set(texts.map((t) => t.id)).size === texts.length, {
      message: 'text ids must be unique',
    }),
  audio: SceneAudioSchema,
  /** Rain, fog… over the picture. Older scenes have none. */
  effects: SceneEffectsSchema.default([]),
  /** Crossfade when it goes live; null = the default. */
  fadeSeconds: PictureFadeSchema.nullable(),
})
export type NarrativeScene = z.infer<typeof NarrativeSceneSchema>

/** Anything the GM can put on the player screen, grouped in areas. */
export const SceneSchema = z.discriminatedUnion('kind', [NarrativeSceneSchema, EncounterSchema])
export type Scene = z.infer<typeof SceneSchema>

/** A scene about to be added to an area: where it goes is decided when it is added. */
export type NewScene =
  | Omit<NarrativeScene, 'areaId' | 'order' | 'updatedAt'>
  | Omit<Encounter, 'areaId' | 'order' | 'updatedAt'>

/** A narrative scene with nothing in it yet: no picture, no text, silence. */
export function createNarrativeScene(id: string, name: string): NewScene {
  return {
    id,
    kind: 'narrative',
    name,
    media: null,
    heading: EMPTY_HEADING,
    texts: [],
    audio: NO_AUDIO,
    effects: [],
    fadeSeconds: null,
  }
}

/** An encounter with nobody on the field yet. */
export function createEncounter(id: string, name: string): NewScene {
  return {
    id,
    kind: 'battle',
    name,
    partyUnitIds: [],
    enemies: [],
    backgroundAssetId: null,
    audio: NO_AUDIO,
    intro: null,
    effects: [],
    transition: null,
    layout: {},
    fadeSeconds: null,
  }
}

export const isEncounter = (scene: Scene): scene is Encounter => scene.kind === 'battle'
export const isNarrativeScene = (scene: Scene): scene is NarrativeScene =>
  scene.kind === 'narrative'

/** One sprite a scene puts on the field, in deployment order: party first, then enemies. */
export type SceneSlotRef = { key: LayoutKey; unitId: UnitId; side: Side; copy: number }

/** Copies per enemy sheet, two rows of the same sheet counting as one. Insertion order. */
function enemyTotals(enemies: readonly SceneEnemy[]): Map<UnitId, number> {
  const totals = new Map<UnitId, number>()
  for (const { unitId, count } of enemies) totals.set(unitId, (totals.get(unitId) ?? 0) + count)
  return totals
}

/** Every sprite the scene deploys, with its layout key. */
export function sceneSlotRefs(scene: Pick<Encounter, 'partyUnitIds' | 'enemies'>): SceneSlotRef[] {
  const refs: SceneSlotRef[] = scene.partyUnitIds.map((unitId) => ({
    key: partyLayoutKey(unitId),
    unitId,
    side: 'ally',
    copy: 1,
  }))
  for (const [unitId, count] of enemyTotals(scene.enemies)) {
    for (let copy = 1; copy <= count; copy++) {
      refs.push({ key: enemyLayoutKey(unitId, copy), unitId, side: 'enemy', copy })
    }
  }
  return refs
}

const isDefaultSprite = (s: SceneSprite) => s.transform === null && s.depth === null && !s.flip

/** Drops layout entries of sprites no longer in the scene, and entries equal to the default. */
export function pruneLayout(
  scene: Pick<Encounter, 'partyUnitIds' | 'enemies' | 'layout'>,
): SceneLayout {
  const keys = new Set(sceneSlotRefs(scene).map((r) => r.key))
  return Object.fromEntries(
    Object.entries(scene.layout).filter(
      ([key, sprite]) => keys.has(key) && !isDefaultSprite(sprite),
    ),
  )
}

/** "Default layout": every sprite back to its automatic slot and depth. Mirroring stays. */
export function resetLayout(layout: SceneLayout, keys?: ReadonlySet<LayoutKey>): SceneLayout {
  const next: SceneLayout = {}
  for (const [key, sprite] of Object.entries(layout)) {
    if (keys && !keys.has(key)) next[key] = sprite
    else if (sprite.flip) next[key] = { ...DEFAULT_SCENE_SPRITE, flip: true }
  }
  return next
}

export type SceneCombatants = {
  combatants: NewCombatant[]
  /** Sheets the scene refers to that no longer exist. */
  missing: UnitId[]
}

/**
 * Expands a scene into the combatants it deploys: party first, then enemies numbered by sheet,
 * each with its layout (position, size, rotation, depth, mirroring). `newId` receives the
 * sprite's layout key, so a preview can use it as the combatant id.
 */
export function sceneCombatants(
  scene: Pick<Encounter, 'partyUnitIds' | 'enemies'> & Partial<Pick<Encounter, 'layout'>>,
  units: ReadonlyMap<UnitId, Unit>,
  newId: (key: LayoutKey) => string,
): SceneCombatants {
  const combatants: NewCombatant[] = []
  const missing: UnitId[] = []
  const layout = scene.layout ?? {}
  const withLayout = (c: NewCombatant, key: LayoutKey): NewCombatant => {
    const sprite = layout[key] ?? DEFAULT_SCENE_SPRITE
    return { ...c, placement: sprite.transform, depth: sprite.depth, flipSprite: sprite.flip }
  }

  for (const unitId of scene.partyUnitIds) {
    const unit = units.get(unitId)
    const key = partyLayoutKey(unitId)
    if (unit?.kind === 'party')
      combatants.push(withLayout(combatantFromUnit(unit, newId(key)), key))
    else missing.push(unitId)
  }

  // Total copies per sheet first, so two rows of the same enemy share one numbering.
  for (const [unitId, count] of enemyTotals(scene.enemies)) {
    const unit = units.get(unitId)
    if (unit?.kind !== 'enemy') {
      missing.push(unitId)
      continue
    }
    numberedNames(unit.name, count, []).forEach((name, i) => {
      const key = enemyLayoutKey(unitId, i + 1)
      combatants.push(withLayout(combatantFromUnit(unit, newId(key), name), key))
    })
  }

  return { combatants, missing }
}

export type PartyWriteBack = { unitId: UnitId; hp: number; mp: number }

/**
 * Party members that left the field between two states, with the PV/PM they had when they
 * left. Their sheets get these values back (statuses are not kept).
 */
export function partyLeavingField(before: BattleState, after: BattleState): PartyWriteBack[] {
  const remaining = new Set(after.combatants.map((c) => c.id))
  return before.combatants.flatMap((c) =>
    c.side === 'ally' && c.unitId && !remaining.has(c.id)
      ? [{ unitId: c.unitId, hp: c.hp, mp: c.mp }]
      : [],
  )
}
