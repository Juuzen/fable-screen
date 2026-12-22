import { z } from 'zod'

/** The kinds of effect, to find them by: the elements of Fabula Ultima, and healing. */
export const EFFECT_TYPES = [
  'fire',
  'ice',
  'earth',
  'air',
  'poison',
  'bolt',
  'light',
  'dark',
  'physical',
  'nonElemental',
  'heal',
] as const
export const EffectTypeSchema = z.enum(EFFECT_TYPES)
export type EffectType = z.infer<typeof EffectTypeSchema>

/**
 * Where a clip plays. On who acts and over the field: once. Travelling from who acts to a
 * target, and on a target: once for each target.
 */
export const CLIP_SPOTS = ['actor', 'travel', 'target', 'field'] as const
export type ClipSpot = (typeof CLIP_SPOTS)[number]
export const isPerTarget = (spot: ClipSpot): boolean => spot === 'travel' || spot === 'target'

export const DRAWINGS = ['slash', 'impact', 'fire', 'ice', 'thunder', 'light', 'shadow'] as const
export type DrawingName = (typeof DRAWINGS)[number]
export const FIELD_CLIPS = ['flash', 'darken', 'shake'] as const
export type FieldClipName = (typeof FIELD_CLIPS)[number]

/** `px:fire/meteor` pixel art, `svg:slash` a drawing, `video:<asset>`, `field:shake`. */
export const ClipSourceSchema = z
  .string()
  .regex(
    new RegExp(
      `^(px:[a-z]+/[a-z-]+|svg:(${DRAWINGS.join('|')})|video:\\S+|field:(${FIELD_CLIPS.join('|')}))$`,
    ),
  )
export type ClipSource = z.infer<typeof ClipSourceSchema>
export type SourceKind = 'px' | 'svg' | 'video' | 'field'
export function parseSource(source: ClipSource): { kind: SourceKind; name: string } {
  const colon = source.indexOf(':')
  return { kind: source.slice(0, colon) as SourceKind, name: source.slice(colon + 1) }
}

export const MAX_EFFECT_MS = 20_000
export const MAX_CLIPS = 40
export const MIN_CLIP_MS = 50
export const MIN_CLIP_SCALE = 0.1
export const MAX_CLIP_SCALE = 5

const id = z.string().min(1)
const at = z.int().min(0).max(MAX_EFFECT_MS)
const length = z.int().min(MIN_CLIP_MS).max(MAX_EFFECT_MS)

export const VisualClipSchema = z.object({
  id,
  kind: z.literal('visual'),
  source: ClipSourceSchema,
  spot: z.enum(CLIP_SPOTS),
  startMs: at,
  durationMs: length,
  /** From its spot, in stage px; x grows in the direction of the action. */
  x: z.number().min(-1920).max(1920),
  y: z.number().min(-1080).max(1080),
  scale: z.number().min(MIN_CLIP_SCALE).max(MAX_CLIP_SCALE),
  rotation: z.number().min(-180).max(180),
  flip: z.boolean(),
  opacity: z.int().min(1).max(100),
  /** Dark to bright; null = its own colours. A flash or a darkening uses the last one. */
  palette: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .min(1)
    .max(12)
    .nullable(),
})
export type VisualClip = z.infer<typeof VisualClipSchema>

/** What who acts does: steps towards the foe, gathers strength, steps back. */
export const MOVES = ['advance', 'cast', 'retreat'] as const
export const MotionClipSchema = z.object({
  id,
  kind: z.literal('motion'),
  move: z.enum(MOVES),
  startMs: at,
  durationMs: length,
})
export type MotionClip = z.infer<typeof MotionClipSchema>

export const SoundClipSchema = z.object({
  id,
  kind: z.literal('sound'),
  assetId: id,
  /** target: heard once for each target. */
  spot: z.enum(['actor', 'target']),
  startMs: at,
  volume: z.int().min(0).max(100),
})
export type SoundClip = z.infer<typeof SoundClipSchema>

export const ClipSchema = z.discriminatedUnion('kind', [
  VisualClipSchema,
  MotionClipSchema,
  SoundClipSchema,
])
export type Clip = z.infer<typeof ClipSchema>

/**
 * A composition on a timeline, prepared with one actor and one target. It speaks of who acts,
 * targets and the field, never of hit points: what the impact does is not its business.
 */
export const StudioEffectSchema = z.object({
  id,
  name: z.string().trim().min(1).max(40),
  type: EffectTypeSchema.nullable(),
  clips: z
    .array(ClipSchema)
    .max(MAX_CLIPS)
    .refine((all) => new Set(all.map((c) => c.id)).size === all.length, {
      message: 'clip ids must be unique',
    }),
  /** When the outcome lands on the first target. */
  impactMs: at,
  /** Between one target (or repetition) and the next; 0 = all together. */
  staggerMs: z.int().min(0).max(5000),
  /** For abilities that strike several times, choosing a target each time. */
  multiple: z.boolean(),
  updatedAt: z.number(),
})
export type StudioEffect = z.infer<typeof StudioEffectSchema>

/** The movement every new effect starts with: step forward, gather strength, step back. */
export const DEFAULT_MOTION = { advanceMs: 280, castMs: 240, holdMs: 380, retreatMs: 280 } as const
/** When the effect proper begins, after that movement. */
export const ACTION_START_MS = DEFAULT_MOTION.advanceMs + DEFAULT_MOTION.castMs

export function defaultMotion(effectMs: number): MotionClip[] {
  const { advanceMs, castMs, holdMs, retreatMs } = DEFAULT_MOTION
  const clip = (move: MotionClip['move'], startMs: number, durationMs: number): MotionClip => ({
    id: move,
    kind: 'motion',
    move,
    startMs,
    durationMs,
  })
  return [
    clip('advance', 0, advanceMs),
    clip('cast', advanceMs, castMs),
    clip('retreat', ACTION_START_MS + effectMs + holdMs, retreatMs),
  ]
}

export function createVisualClip(
  clipId: string,
  source: ClipSource,
  patch: Partial<Omit<VisualClip, 'id' | 'kind' | 'source'>> = {},
): VisualClip {
  return {
    id: clipId,
    kind: 'visual',
    source,
    spot: 'target',
    startMs: ACTION_START_MS,
    durationMs: 1000,
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    flip: false,
    opacity: 100,
    palette: null,
    ...patch,
  }
}

/** One picture on each target, with the default movement around it. */
export function simpleEffect(
  effectId: string,
  name: string,
  source: ClipSource,
  { durationMs, impactAt, scale = 1 }: { durationMs: number; impactAt: number; scale?: number },
): StudioEffect {
  return {
    id: effectId,
    name,
    type: null,
    clips: [
      ...defaultMotion(durationMs),
      createVisualClip('visual', source, { durationMs, scale }),
    ],
    impactMs: ACTION_START_MS + Math.round(durationMs * impactAt),
    staggerMs: 0,
    multiple: false,
    updatedAt: 0,
  }
}
