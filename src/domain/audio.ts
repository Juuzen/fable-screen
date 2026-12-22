import { z } from 'zod'

import { AssetIdSchema, type AssetId } from './asset'
import { FadeSecondsSchema } from './fades'

/** Past this many ambient sounds at once the browser struggles. */
export const MAX_AMBIENT = 16
export const MAX_VOLUME = 100
export const MAX_PAUSE_SECONDS = 600

/** How a track plays. Loop points in seconds: it starts from 0, then repeats start → end. */
export const TrackSettingsSchema = z.object({
  volume: z.int().min(0).max(MAX_VOLUME),
  loop: z.boolean(),
  loopStart: z.number().min(0),
  /** null = the end of the file. */
  loopEnd: z.number().min(0).nullable(),
  fadeSeconds: FadeSecondsSchema,
})
export type TrackSettings = z.infer<typeof TrackSettingsSchema>

/** What a scene or an encounter sets of its own; the rest comes from the track, in the library. */
const OverridesSchema = TrackSettingsSchema.partial()

/** Instead of looping: plays once, then again after a random pause within these seconds. */
export const PausesSchema = z
  .object({
    min: z.number().min(0).max(MAX_PAUSE_SECONDS),
    max: z.number().min(0).max(MAX_PAUSE_SECONDS),
  })
  .refine((p) => p.min <= p.max, { message: 'min must not exceed max' })
export type Pauses = z.infer<typeof PausesSchema>
export const DEFAULT_PAUSES: Pauses = { min: 10, max: 40 }

/** A track of the library tied to a scene or an encounter. The same track may be tied twice. */
export const MusicLinkSchema = z.object({
  id: z.string().min(1),
  assetId: AssetIdSchema,
  settings: OverridesSchema,
})
export type MusicLink = z.infer<typeof MusicLinkSchema>
export const AmbientLinkSchema = MusicLinkSchema.extend({ pauses: PausesSchema.nullable() })
export type AmbientLink = z.infer<typeof AmbientLinkSchema>

/** The sound of a scene or an encounter. */
export const SceneAudioSchema = z.object({
  /** Tracks the GM picks from while live. */
  music: z.array(MusicLinkSchema),
  /** The one that starts by itself; null = none. */
  defaultMusicId: z.string().min(1).nullable(),
  /** All of them start by themselves. */
  ambient: z.array(AmbientLinkSchema).max(MAX_AMBIENT),
})
export type SceneAudio = z.infer<typeof SceneAudioSchema>
export const NO_AUDIO: SceneAudio = { music: [], defaultMusicId: null, ambient: [] }

/** One track that starts by itself. */
export const singleTrack = (
  assetId: AssetId,
  settings: MusicLink['settings'] = {},
): SceneAudio => ({
  ...NO_AUDIO,
  music: [{ id: 'music', assetId, settings }],
  defaultMusicId: 'music',
})

/** Played once, whole, before an encounter's music. Its fade is how the music before it leaves. */
export const IntroLinkSchema = z.object({
  assetId: AssetIdSchema,
  volume: z.int().min(0).max(MAX_VOLUME),
  /** null = as the track in the library, or the default. */
  fadeSeconds: FadeSecondsSchema.nullable(),
})
export type IntroLink = z.infer<typeof IntroLinkSchema>

// ── Ready to play: nothing left to look up in the library ────────────────────

export const TrackSchema = TrackSettingsSchema.extend({
  /** The link of the scene it comes from; null when the GM took it from the library live. */
  linkId: z.string().min(1).nullable(),
  assetId: AssetIdSchema,
  durationSeconds: z.number().min(0).nullable(),
})
export type Track = z.infer<typeof TrackSchema>
export const AmbientTrackSchema = TrackSchema.extend({ pauses: PausesSchema.nullable() })
export type AmbientTrack = z.infer<typeof AmbientTrackSchema>

export const AudioPlanSchema = z.object({
  music: z.array(TrackSchema),
  defaultMusicId: z.string().min(1).nullable(),
  ambient: z.array(AmbientTrackSchema),
})
export type AudioPlan = z.infer<typeof AudioPlanSchema>
export const SILENT_PLAN: AudioPlan = { music: [], defaultMusicId: null, ambient: [] }

/** What the plan needs to know about a file of the library. */
export type TrackSource = {
  durationMs: number | null
  track: Omit<TrackSettings, 'fadeSeconds'> & { fadeSeconds: number | null }
}

/** A track with its three levels put together: app defaults, library, link. */
export function resolveTrack(
  assetId: AssetId,
  source: TrackSource,
  defaultFade: number,
  link: Pick<MusicLink, 'id' | 'settings'> | null = null,
): Track {
  const { volume, loop, loopStart, loopEnd, fadeSeconds } = source.track
  return {
    volume,
    loop,
    loopStart,
    loopEnd,
    fadeSeconds: fadeSeconds ?? defaultFade,
    ...link?.settings,
    linkId: link?.id ?? null,
    assetId,
    durationSeconds: source.durationMs === null ? null : source.durationMs / 1000,
  }
}

/** Links to files no longer in the library are left out. */
export function resolveAudio(
  audio: SceneAudio,
  sources: ReadonlyMap<AssetId, TrackSource>,
  defaultFade: number,
): AudioPlan {
  const tracks = <L extends MusicLink>(links: readonly L[]) =>
    links.flatMap((link) => {
      const source = sources.get(link.assetId)
      return source ? [{ link, track: resolveTrack(link.assetId, source, defaultFade, link) }] : []
    })
  return {
    music: tracks(audio.music).map(({ track }) => track),
    defaultMusicId: audio.defaultMusicId,
    ambient: tracks(audio.ambient).map(({ link, track }) => ({ ...track, pauses: link.pauses })),
  }
}

export const IntroSchema = z.object({
  assetId: AssetIdSchema,
  volume: z.int().min(0).max(MAX_VOLUME),
  fadeSeconds: FadeSecondsSchema,
  /** Known, or there is no telling when the fighters come in. */
  durationSeconds: z.number().positive(),
})
export type Intro = z.infer<typeof IntroSchema>

/** null when the file is gone, or its length is unknown. */
export function resolveIntro(
  link: IntroLink | null,
  source: TrackSource | undefined,
  defaultFade: number,
): Intro | null {
  if (!link || !source?.durationMs) return null
  return {
    assetId: link.assetId,
    volume: link.volume,
    fadeSeconds: link.fadeSeconds ?? source.track.fadeSeconds ?? defaultFade,
    durationSeconds: source.durationMs / 1000,
  }
}

export const defaultTrack = (plan: AudioPlan): Track | null =>
  plan.music.find((m) => m.linkId === plan.defaultMusicId) ?? null

// ── Playing now ──────────────────────────────────────────────────────────────

export const PlayingMusicSchema = TrackSchema.extend({
  /** A new run is a new start, even of the same track. */
  run: z.int().min(0),
  /** Started by itself, as the default of what is on air (not picked by the GM). */
  byDefault: z.boolean(),
  startedAt: z.number(),
})
export type PlayingMusic = z.infer<typeof PlayingMusicSchema>

export const PlayingIntroSchema = IntroSchema.extend({
  run: z.int().min(0),
  startedAt: z.number(),
})
export type PlayingIntro = z.infer<typeof PlayingIntroSchema>

export const AmbientInstanceSchema = AmbientTrackSchema.extend({
  id: z.string().min(1),
  /** Where it starts, as a fraction of the track: copies of one sound never overlap. */
  offset: z.number().min(0).max(1),
  /** Seed of its random pauses, so every screen makes the same ones. */
  seed: z.int().min(0),
})
export type AmbientInstance = z.infer<typeof AmbientInstanceSchema>

/** Authoritative: the Display plays exactly this. */
export const LiveAudioSchema = z.object({
  /** While it plays, `music` is what comes after it. */
  intro: PlayingIntroSchema.nullable().default(null),
  music: PlayingMusicSchema.nullable(),
  ambient: z.array(AmbientInstanceSchema),
  /** Counts the starts of music so far. */
  runs: z.int().min(0),
})
export type LiveAudio = z.infer<typeof LiveAudioSchema>
export const SILENCE: LiveAudio = { intro: null, music: null, ambient: [], runs: 0 }

/** Chance and time come from outside, so the rules stay testable. */
export type AudioEnv = { random: () => number; now: () => number }

export const isFinished = (m: PlayingMusic, now: number): boolean =>
  !m.loop && m.durationSeconds !== null && now - m.startedAt > m.durationSeconds * 1000

/** When the intro ends, in the clock of `startedAt`; 0 when there is none. */
export const introEndsAt = (intro: PlayingIntro | null): number =>
  intro ? intro.startedAt + intro.durationSeconds * 1000 : 0

export function startMusic(
  audio: LiveAudio,
  track: Track | null,
  byDefault: boolean,
  env: AudioEnv,
): LiveAudio {
  if (!track) return audio.music ? { ...audio, music: null } : audio
  const run = audio.runs + 1
  const startedAt = Math.max(env.now(), introEndsAt(audio.intro))
  return { ...audio, runs: run, music: { ...track, run, byDefault, startedAt } }
}

/** Inside the widest gap between the copies already playing, never close to either end of it. */
export function freeOffset(taken: readonly number[], random: () => number): number {
  if (taken.length === 0) return 0
  const sorted = [...taken].sort((a, b) => a - b)
  const gaps = sorted.map((from, i) => ({ from, size: (sorted[i + 1] ?? sorted[0]! + 1) - from }))
  const widest = gaps.reduce((best, gap) => (gap.size > best.size ? gap : best))
  return (widest.from + widest.size * (0.25 + random() * 0.5)) % 1
}

export function addAmbient(
  audio: LiveAudio,
  id: string,
  track: AmbientTrack,
  env: AudioEnv,
): LiveAudio {
  if (audio.ambient.length >= MAX_AMBIENT || audio.ambient.some((a) => a.id === id)) return audio
  const copies = audio.ambient.filter((a) => a.assetId === track.assetId)
  const offset = freeOffset(
    copies.map((c) => c.offset),
    env.random,
  )
  const seed = Math.floor(env.random() * 2 ** 31)
  return { ...audio, ambient: [...audio.ambient, { ...track, id, offset, seed }] }
}

function withIntro(audio: LiveAudio, intro: Intro | null, env: AudioEnv): LiveAudio {
  if (!intro) return { ...audio, intro: null }
  const run = audio.runs + 1
  return { ...audio, runs: run, intro: { ...intro, run, startedAt: env.now() } }
}

/**
 * A scene or an encounter takes the screen. Only what is playing and belongs to both goes on:
 * the music when it is the default of both, each ambient sound tied to both (counting copies).
 * Everything else stops, what the GM added live included; the rest of the plan starts.
 */
export function enterPlan(
  current: LiveAudio,
  plan: AudioPlan,
  idPrefix: string,
  env: AudioEnv,
  { restartMusic = false, intro = null }: { restartMusic?: boolean; intro?: Intro | null } = {},
): LiveAudio {
  const wanted = defaultTrack(plan)
  const playing = current.music
  const common =
    wanted !== null &&
    playing !== null &&
    !restartMusic &&
    !intro &&
    playing.byDefault &&
    playing.assetId === wanted.assetId &&
    !isFinished(playing, env.now())
  const withMusic = common
    ? { ...current, intro: null, music: { ...playing, ...wanted } }
    : startMusic(withIntro(current, intro, env), wanted, true, env)

  const tied = current.ambient.filter((a) => a.linkId !== null)
  const matched = plan.ambient.map((track) => {
    const i = tied.findIndex((a) => a.assetId === track.assetId)
    return { track, instance: i < 0 ? null : tied.splice(i, 1)[0]! }
  })
  const kept = matched.flatMap(({ track, instance }) =>
    instance ? [{ ...instance, ...track }] : [],
  )
  return matched
    .filter((m) => m.instance === null)
    .reduce<LiveAudio>(
      (audio, { track }) => addAmbient(audio, `${idPrefix}:${track.linkId}`, track, env),
      { ...withMusic, ambient: kept },
    )
}

const sameTrack = (a: Track, b: Track) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The scene on air was edited: only what changed in the plan is heard. Changes made live on
 * tracks that the edit did not touch stay.
 */
export function updatePlan(
  current: LiveAudio,
  before: AudioPlan,
  after: AudioPlan,
  idPrefix: string,
  env: AudioEnv,
): LiveAudio {
  let next = current
  const playing = current.music
  const wasDefault = playing ? playing.byDefault : before.defaultMusicId === null
  if (before.defaultMusicId !== after.defaultMusicId && wasDefault) {
    if (playing?.linkId !== after.defaultMusicId || playing === null) {
      next = startMusic(next, defaultTrack(after), true, env)
    }
  } else if (playing?.linkId) {
    const old = before.music.find((m) => m.linkId === playing.linkId)
    const now = after.music.find((m) => m.linkId === playing.linkId)
    if (old && !now) next = { ...next, music: null }
    else if (old && now && !sameTrack(old, now)) next = { ...next, music: { ...playing, ...now } }
  }

  const old = new Map(before.ambient.map((a) => [a.linkId, a]))
  const now = new Map(after.ambient.map((a) => [a.linkId, a]))
  const ambient = next.ambient.flatMap((instance) => {
    // Saved into the scene while playing: the link took the id of the instance.
    const saved = instance.linkId === null ? now.get(instance.id) : undefined
    if (saved) return [{ ...instance, ...saved }]
    const was = old.get(instance.linkId)
    if (!was) return [instance]
    const is = now.get(instance.linkId)
    if (!is) return []
    return [sameTrack(was, is) ? instance : { ...instance, ...is }]
  })
  if (JSON.stringify(ambient) !== JSON.stringify(next.ambient)) next = { ...next, ambient }
  return after.ambient
    .filter((a) => !old.has(a.linkId) && !ambient.some((i) => i.linkId === a.linkId))
    .reduce((audio, track) => addAmbient(audio, `${idPrefix}:${track.linkId}`, track, env), next)
}

/** The links that would make the scene sound as it does now ("Save in the scene"). */
export function audioFromLive(
  scene: SceneAudio,
  live: LiveAudio,
  sources: ReadonlyMap<AssetId, TrackSource>,
  defaultFade: number,
  newId: () => string,
): SceneAudio {
  /** Only what differs from the library: the rest keeps following it. */
  const overrides = (track: Track): MusicLink['settings'] => {
    const source = sources.get(track.assetId)
    if (!source) return {}
    const base = resolveTrack(track.assetId, source, defaultFade)
    const keys = Object.keys(TrackSettingsSchema.shape) as (keyof TrackSettings)[]
    return Object.fromEntries(keys.filter((k) => track[k] !== base[k]).map((k) => [k, track[k]]))
  }
  const { music } = live
  const known = music && scene.music.find((m) => m.id === music.linkId)
  const link = music && {
    id: known?.id ?? newId(),
    assetId: music.assetId,
    settings: overrides(music),
  }
  return {
    music: !link
      ? scene.music
      : known
        ? scene.music.map((m) => (m.id === link.id ? link : m))
        : [...scene.music, link],
    defaultMusicId: link?.id ?? null,
    ambient: live.ambient.map((a) => ({
      id: a.linkId ?? a.id,
      assetId: a.assetId,
      settings: overrides(a),
      pauses: a.pauses,
    })),
  }
}
