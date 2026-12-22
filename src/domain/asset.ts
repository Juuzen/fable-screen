import { z } from 'zod'

import { FadeSecondsSchema } from './fades'
import { BUILTIN_EFFECTS, type EffectId } from './effect'

/** What a file is, decided by its MIME type (or, for fonts, its extension) when it is uploaded. */
export const ASSET_KINDS = ['image', 'video', 'audio', 'font'] as const
export const AssetKindSchema = z.enum(ASSET_KINDS)
export type AssetKind = z.infer<typeof AssetKindSchema>

/**
 * Which shelf of the library a file sits on. It decides where the file is offered:
 * sheet art (sprites and portraits), backgrounds, effect videos, videos to lay over a scene,
 * music, sound effects, fonts.
 */
export const ASSET_ROLES = [
  'art',
  'background',
  'effect',
  'overlay',
  'music',
  'sfx',
  'font',
] as const
export const AssetRoleSchema = z.enum(ASSET_ROLES)
export type AssetRole = z.infer<typeof AssetRoleSchema>

/** Kinds of file each shelf accepts. Backgrounds may be still images or looping videos. */
export const ROLE_KINDS: Record<AssetRole, readonly AssetKind[]> = {
  art: ['image'],
  background: ['image', 'video'],
  effect: ['video'],
  overlay: ['video'],
  music: ['audio'],
  sfx: ['audio'],
  font: ['font'],
}

export const AssetIdSchema = z.string().min(1)
export type AssetId = z.infer<typeof AssetIdSchema>

export const MAX_TRACK_TAGS = 12

/** Background sound: what a track is offered as, and how it plays unless a scene says otherwise. */
export const TrackInfoSchema = z.object({
  music: z.boolean(),
  ambient: z.boolean(),
  tags: z.array(z.string().trim().min(1).max(30)).max(MAX_TRACK_TAGS),
  volume: z.int().min(0).max(100),
  loop: z.boolean(),
  loopStart: z.number().min(0),
  loopEnd: z.number().min(0).nullable(),
  /** null = the default of the settings. */
  fadeSeconds: FadeSecondsSchema.nullable(),
})
export type TrackInfo = z.infer<typeof TrackInfoSchema>

export const DEFAULT_TRACK_INFO: TrackInfo = {
  music: true,
  ambient: false,
  tags: [],
  volume: 100,
  loop: true,
  loopStart: 0,
  loopEnd: null,
  fadeSeconds: null,
}

/** A file in the library. The bytes are stored separately; this is what lists and pickers read. */
export const AssetMetaSchema = z.object({
  id: AssetIdSchema,
  name: z.string().trim().min(1).max(120),
  kind: AssetKindSchema,
  role: AssetRoleSchema,
  mime: z.string().min(1),
  size: z.int().min(0),
  /** Pixel size of images and videos; null for audio or when unknown. */
  width: z.int().min(0).nullable(),
  height: z.int().min(0).nullable(),
  /** Length of videos and audio, in milliseconds; null for images or when unknown. */
  durationMs: z.int().min(0).nullable(),
  createdAt: z.number(),
  /** Only read on the music shelf, which holds ambient sounds too. Older files have none. */
  track: TrackInfoSchema.default(DEFAULT_TRACK_INFO),
})
export type AssetMeta = z.infer<typeof AssetMetaSchema>

/** Kind of a file from its MIME type; null when the app cannot use it. */
export function kindOfMime(mime: string): AssetKind | null {
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime.startsWith('font/')) return 'font'
  return null
}

const FONT_MIMES: Record<string, string> = {
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
}

/**
 * MIME type of a font file from its name. Browsers often report fonts with an empty or a
 * legacy type (`application/x-font-ttf`), so the extension decides.
 */
export function fontMimeOf(fileName: string): string | null {
  const extension = /.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase()
  return (extension && FONT_MIMES[extension]) || null
}

/**
 * What a file is and the MIME type to store it with: the browser's type for pictures and
 * sounds, the one matching the extension for fonts. null when the app cannot use it.
 */
export function classifyFile(
  mime: string,
  fileName = '',
): { kind: AssetKind; mime: string } | null {
  const fontMime = fontMimeOf(fileName)
  if (fontMime) return { kind: 'font', mime: fontMime }
  const kind = kindOfMime(mime)
  return kind ? { kind, mime } : null
}

/** Whether a file of this kind can go on this shelf. */
export function fitsRole(kind: AssetKind, role: AssetRole): boolean {
  return ROLE_KINDS[role].includes(kind)
}

// ── Custom effects ───────────────────────────────────────────────────────────

export const MIN_EFFECT_SCALE = 0.25
export const MAX_EFFECT_SCALE = 3

/** A video effect made by the GM, e.g. "Fiamma nera": a .webm, when it hits, how big it is. */
export const CustomEffectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  videoAssetId: AssetIdSchema,
  /** Length of the video, copied from the asset when it is chosen. */
  durationMs: z.int().min(100).max(20_000),
  /** When the hit lands, as a fraction of the video (bars and numbers update then). */
  impactAt: z.number().min(0.05).max(0.95),
  /** Size relative to the built-in effects' 400 px box. */
  scale: z.number().min(MIN_EFFECT_SCALE).max(MAX_EFFECT_SCALE),
  /** Sound played on impact; null = the defaults (see SoundSettings). */
  soundAssetId: AssetIdSchema.nullable(),
  updatedAt: z.number(),
})
export type CustomEffect = z.infer<typeof CustomEffectSchema>

// ── Sounds ───────────────────────────────────────────────────────────────────

export const SYSTEM_SOUNDS = ['hit', 'heal', 'ko', 'battleStart'] as const
export type SystemSound = (typeof SYSTEM_SOUNDS)[number]

/** Music that replaces the battle's when it ends in victory or defeat. */
export const OutcomeMusicSchema = z.object({
  assetId: AssetIdSchema.nullable(),
  /** Loop it (a theme) or play it once (a fanfare). */
  loop: z.boolean(),
})
export type OutcomeMusic = z.infer<typeof OutcomeMusicSchema>

/** Which sound plays when, stored once in the library and read by the Display. */
export const SoundSettingsSchema = z.object({
  /** Fallbacks when an action has no sound of its own: hit, heal, KO, start of battle. */
  system: z.object(
    Object.fromEntries(SYSTEM_SOUNDS.map((s) => [s, AssetIdSchema.nullable()])) as Record<
      SystemSound,
      z.ZodNullable<typeof AssetIdSchema>
    >,
  ),
  /** Sound of each built-in effect, played on impact. */
  effects: z.object(
    Object.fromEntries(BUILTIN_EFFECTS.map((e) => [e, AssetIdSchema.nullable()])) as Record<
      EffectId,
      z.ZodNullable<typeof AssetIdSchema>
    >,
  ),
  /** Victory and defeat music; flee and custom endings have none. */
  outcomes: z.object({ victory: OutcomeMusicSchema, defeat: OutcomeMusicSchema }),
})
export type SoundSettings = z.infer<typeof SoundSettingsSchema>

export function createDefaultSoundSettings(): SoundSettings {
  return {
    system: { hit: null, heal: null, ko: null, battleStart: null },
    effects: {
      slash: null,
      impact: null,
      fire: null,
      ice: null,
      thunder: null,
      light: null,
      shadow: null,
    },
    outcomes: {
      victory: { assetId: null, loop: false },
      defeat: { assetId: null, loop: false },
    },
  }
}
