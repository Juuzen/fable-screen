import { z } from 'zod'

import { AssetIdSchema } from './asset'
import { HEADING_ID, LiveHeadingSchema, resolveHeading } from './heading'
import { SceneMediaSchema, type NarrativeScene } from './scene'
import {
  DEFAULT_SHOW_DEFAULTS,
  FadeSecondsSchema,
  PictureFadeSchema,
  type ShowDefaults,
} from './showDefaults'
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
  audio: z.object({
    assetId: AssetIdSchema.nullable(),
    fadeSeconds: FadeSecondsSchema,
  }),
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
  }
}

/** The snapshot of a scene going live: its own timings, or the defaults where it has none. */
export function resolveLiveScene(scene: NarrativeScene, defaults: ShowDefaults): LiveScene {
  return {
    sceneId: scene.id,
    name: scene.name,
    media: scene.media,
    heading: resolveHeading(scene.heading, defaults.heading),
    texts: scene.texts,
    audio: {
      assetId: scene.audio.assetId,
      fadeSeconds: scene.audio.fadeSeconds ?? defaults.musicFadeSeconds,
    },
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
  | { type: 'ENTER_BATTLE'; fadeSeconds?: number }
  /** Back to the narrative scene that was on before the battle. */
  | { type: 'EXIT_BATTLE' }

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
export function applyShowCommand(state: ShowState, command: ShowCommand): ShowState {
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
      return { ...state, live: command.scene, textVisibility }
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

    case 'ENTER_BATTLE':
      if (state.mode === 'battle') return state
      return {
        ...state,
        mode: 'battle',
        cue: state.cue + 1,
        fadeSeconds: command.fadeSeconds ?? DEFAULT_SHOW_DEFAULTS.fadeSeconds,
      }

    case 'EXIT_BATTLE':
      if (state.mode === 'scene') return state
      return {
        ...state,
        mode: 'scene',
        cue: state.cue + 1,
        // Leaving with no scene behind: to black, with the fade the battle came in with.
        fadeSeconds: state.live?.fadeSeconds ?? state.fadeSeconds,
        // Coming back is entering the scene again.
        textVisibility: state.live ? initialVisibility(state.live) : {},
      }
  }
}
