import { z } from 'zod'

import {
  MANUAL_EFFECT_FADE_SECONDS,
  SceneEffectsSchema,
  setEffect,
  TransitionSchema,
  updateEffects,
  type AmbientRef,
  type SceneEffect,
  type Transition,
} from './ambience'
import type { AssetId } from './asset'
import {
  addAmbient,
  AudioPlanSchema,
  enterPlan,
  LiveAudioSchema,
  resolveAudio,
  SILENCE,
  SILENT_PLAN,
  startMusic,
  updatePlan,
  type AmbientTrack,
  type AudioEnv,
  type AudioPlan,
  type Intro,
  type LiveAudio,
  type Pauses,
  type Track,
  type TrackSettings,
  type TrackSource,
} from './audio'
import { PictureFadeSchema } from './fades'
import { HEADING_ID, LiveHeadingSchema, resolveHeading } from './heading'
import { SceneMediaSchema, type NarrativeScene } from './scene'
import { DEFAULT_SHOW_DEFAULTS, type ShowDefaults } from './showDefaults'
import { MAX_TEXT_LENGTH, TextOverlaySchema, TextStyleSchema } from './text'

/**
 * The narrative scene on the player screen, as a snapshot: every timing already resolved
 * against the defaults, so the Display needs neither the library nor the settings.
 */
export const LiveSceneSchema = z.object({
  sceneId: z.string().min(1),
  name: z.string(),
  media: SceneMediaSchema.nullable(),
  /** Title and subtitle; null = none. */
  heading: LiveHeadingSchema.nullable().default(null),
  texts: z.array(TextOverlaySchema),
  audio: AudioPlanSchema,
  effects: SceneEffectsSchema.default([]),
  fadeSeconds: PictureFadeSchema,
})
export type LiveScene = z.infer<typeof LiveSceneSchema>

/** A line the GM improvises at the table, outside any scene. */
export const QuickTextSchema = z.object({
  text: z.string().max(MAX_TEXT_LENGTH),
  style: TextStyleSchema,
  visible: z.boolean(),
})
export type QuickText = z.infer<typeof QuickTextSchema>

/** A black screen over everything; with audio, the music fades out too. */
export const BlackoutSchema = z.object({ on: z.boolean(), withAudio: z.boolean() })
export type Blackout = z.infer<typeof BlackoutSchema>

export const SHOW_MODES = ['scene', 'battle'] as const

/**
 * What is on air, decided by the Master. `mode` says whether the players see the narrative
 * scene or the battle; the narrative scene stays in `live` during a battle, so the screen
 * goes back to it when the battle ends. `cue` grows every time the picture changes: the
 * Display crossfades from one cue to the next.
 */
export const ShowStateSchema = z.object({
  mode: z.enum(SHOW_MODES),
  cue: z.int().min(0),
  /** How long the change to the current picture lasts: the fade of what came in. */
  fadeSeconds: PictureFadeSchema,
  live: LiveSceneSchema.nullable(),
  /** Which texts of the live scene are on screen, by text id; HEADING_ID for its heading. */
  textVisibility: z.record(z.string(), z.boolean()),
  quickText: QuickTextSchema.nullable(),
  blackout: BlackoutSchema,
  /** What the battle came in with instead of a crossfade; null otherwise. */
  transition: TransitionSchema.nullable().default(null),
  /** The effects over the picture now, and how long the last change to them takes. */
  effects: SceneEffectsSchema.default([]),
  effectsFadeSeconds: PictureFadeSchema.default(MANUAL_EFFECT_FADE_SECONDS),
  /** The music and the ambient sounds playing now. */
  audio: LiveAudioSchema,
})
export type ShowState = z.infer<typeof ShowStateSchema>

export function createEmptyShow(): ShowState {
  return {
    mode: 'scene',
    cue: 0,
    fadeSeconds: DEFAULT_SHOW_DEFAULTS.fadeSeconds,
    live: null,
    textVisibility: {},
    quickText: null,
    blackout: { on: false, withAudio: false },
    transition: null,
    effects: [],
    effectsFadeSeconds: MANUAL_EFFECT_FADE_SECONDS,
    audio: SILENCE,
  }
}

/** The snapshot of a scene going live: its own timings, or the defaults where it has none. */
export function resolveLiveScene(
  scene: NarrativeScene,
  defaults: ShowDefaults,
  /** The library's tracks; a preview without sound needs none. */
  tracks: ReadonlyMap<AssetId, TrackSource> = new Map(),
): LiveScene {
  return {
    sceneId: scene.id,
    name: scene.name,
    media: scene.media,
    heading: resolveHeading(scene.heading, defaults.heading),
    texts: scene.texts,
    audio: resolveAudio(scene.audio, tracks, defaults.musicFadeSeconds),
    effects: scene.effects,
    fadeSeconds: scene.fadeSeconds ?? defaults.fadeSeconds,
  }
}

export type ShowCommand =
  /** Puts a scene on the player screen (leaving the battle, if one was shown). */
  | { type: 'GO_LIVE'; scene: LiveScene }
  /** The live scene was edited: the screen follows without a new transition. */
  | { type: 'REFRESH_LIVE'; scene: LiveScene }
  | { type: 'SET_TEXT_VISIBLE'; textId: string; visible: boolean }
  | { type: 'SET_QUICK_TEXT'; quickText: QuickText | null }
  | { type: 'SET_BLACKOUT'; on: boolean; withAudio?: boolean }
  /** The battle takes the screen; the narrative scene waits behind it. */
  | {
      type: 'ENTER_BATTLE'
      fadeSeconds?: number
      audio?: AudioPlan
      intro?: Intro | null
      effects?: SceneEffect[]
      transition?: Transition | null
    }
  /** The intro track is over: what comes after it goes on alone. */
  | { type: 'END_INTRO' }
  /** Back to the narrative scene that was on before the battle. */
  | { type: 'EXIT_BATTLE' }
  /** Puts an effect on, changes its opacity (1–100), or takes it off (null). */
  | { type: 'SET_EFFECT'; effect: AmbientRef; opacity: number | null }
  // Live sound: heard until the next change of scene, never written to the library.
  /** Replaces the music in progress; null stops it. */
  | { type: 'PLAY_MUSIC'; track: Track | null }
  | { type: 'SET_MUSIC'; changes: Partial<TrackSettings> }
  | { type: 'ADD_AMBIENT'; id: string; track: AmbientTrack }
  | { type: 'SET_AMBIENT'; id: string; changes: Partial<TrackSettings & { pauses: Pauses | null }> }
  | { type: 'STOP_AMBIENT'; id: string }

const REAL_ENV: AudioEnv = { random: () => Math.random(), now: () => Date.now() }

/** What appears on its own when a scene goes live (the heading after its delay). */
function initialVisibility(scene: LiveScene): Record<string, boolean> {
  return {
    ...Object.fromEntries(scene.texts.map((t) => [t.id, t.autoShow])),
    ...(scene.heading && { [HEADING_ID]: scene.heading.stay !== 'manual' }),
  }
}

/**
 * Applies a command of the GM to what is on air. Pure; returns the same object when the
 * command changes nothing, so no-op commands are not sent to the Display.
 */
export function applyShowCommand(
  state: ShowState,
  command: ShowCommand,
  env: AudioEnv = REAL_ENV,
): ShowState {
  const sounding = (audio: LiveAudio) => (audio === state.audio ? state : { ...state, audio })
  switch (command.type) {
    case 'GO_LIVE':
      return {
        ...state,
        mode: 'scene',
        cue: state.cue + 1,
        fadeSeconds: command.scene.fadeSeconds,
        live: command.scene,
        textVisibility: initialVisibility(command.scene),
        // An improvised line belongs to the moment: it does not follow into the next scene.
        quickText: state.quickText && { ...state.quickText, visible: false },
        audio: enterPlan(state.audio, command.scene.audio, `${state.cue + 1}`, env),
        transition: null,
        effects: command.scene.effects,
        effectsFadeSeconds: command.scene.fadeSeconds,
      }

    case 'REFRESH_LIVE': {
      if (state.live?.sceneId !== command.scene.sceneId) return state
      // Texts already on screen keep their state; texts added meanwhile wait for the GM.
      const { heading, texts } = command.scene
      const textVisibility = {
        ...Object.fromEntries(texts.map((t) => [t.id, state.textVisibility[t.id] ?? false])),
        ...(heading && {
          // Written while on air: it shows, as it would have on entering the scene.
          [HEADING_ID]: state.textVisibility[HEADING_ID] ?? heading.stay !== 'manual',
        }),
      }
      const audio =
        state.mode === 'scene'
          ? updatePlan(state.audio, state.live.audio, command.scene.audio, `${state.cue}`, env)
          : state.audio
      const effects =
        state.mode === 'scene'
          ? updateEffects(state.effects, state.live.effects, command.scene.effects)
          : state.effects
      return {
        ...state,
        live: command.scene,
        textVisibility,
        audio,
        effects,
        effectsFadeSeconds: MANUAL_EFFECT_FADE_SECONDS,
      }
    }

    case 'SET_TEXT_VISIBLE': {
      const known =
        command.textId === HEADING_ID
          ? state.live?.heading != null
          : (state.live?.texts.some((t) => t.id === command.textId) ?? false)
      if (!known || (state.textVisibility[command.textId] ?? false) === command.visible) {
        return state
      }
      return {
        ...state,
        textVisibility: { ...state.textVisibility, [command.textId]: command.visible },
      }
    }

    case 'SET_QUICK_TEXT':
      return { ...state, quickText: command.quickText }

    case 'SET_BLACKOUT': {
      const withAudio = command.withAudio ?? state.blackout.withAudio
      if (state.blackout.on === command.on && state.blackout.withAudio === withAudio) return state
      return { ...state, blackout: { on: command.on, withAudio } }
    }

    case 'ENTER_BATTLE': {
      if (state.mode === 'battle') return state
      const fadeSeconds = command.fadeSeconds ?? DEFAULT_SHOW_DEFAULTS.fadeSeconds
      return {
        ...state,
        mode: 'battle',
        cue: state.cue + 1,
        fadeSeconds,
        transition: command.transition ?? null,
        effects: command.effects ?? [],
        effectsFadeSeconds: fadeSeconds,
        audio: enterPlan(state.audio, command.audio ?? SILENT_PLAN, `${state.cue + 1}`, env, {
          intro: command.intro,
        }),
      }
    }

    case 'EXIT_BATTLE':
      if (state.mode === 'scene') return state
      return {
        ...state,
        mode: 'scene',
        cue: state.cue + 1,
        // Leaving with no scene behind: to black, with the fade the battle came in with.
        fadeSeconds: state.live?.fadeSeconds ?? state.fadeSeconds,
        transition: null,
        effects: state.live?.effects ?? [],
        effectsFadeSeconds: state.live?.fadeSeconds ?? state.fadeSeconds,
        // Coming back is entering the scene again.
        textVisibility: state.live ? initialVisibility(state.live) : {},
        audio: enterPlan(state.audio, state.live?.audio ?? SILENT_PLAN, `${state.cue + 1}`, env, {
          restartMusic: true,
        }),
      }

    case 'SET_EFFECT': {
      const effects = setEffect(state.effects, command.effect, command.opacity)
      return { ...state, effects, effectsFadeSeconds: MANUAL_EFFECT_FADE_SECONDS }
    }

    case 'END_INTRO':
      return state.audio.intro ? sounding({ ...state.audio, intro: null }) : state

    case 'PLAY_MUSIC':
      return sounding(startMusic(state.audio, command.track, false, env))

    case 'SET_MUSIC':
      if (!state.audio.music) return state
      return sounding({ ...state.audio, music: { ...state.audio.music, ...command.changes } })

    case 'ADD_AMBIENT':
      return sounding(addAmbient(state.audio, command.id, command.track, env))

    case 'SET_AMBIENT':
      return sounding({
        ...state.audio,
        ambient: state.audio.ambient.map((a) =>
          a.id === command.id ? { ...a, ...command.changes } : a,
        ),
      })

    case 'STOP_AMBIENT':
      return sounding({
        ...state.audio,
        ambient: state.audio.ambient.filter((a) => a.id !== command.id),
      })
  }
}
