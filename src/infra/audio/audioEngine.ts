import type { AmbientInstance, AssetId, PlayingIntro, PlayingMusic } from '@/domain'

import {
  bufferDeck,
  createVoice,
  seededRandom,
  streamDeck,
  type Voice,
  type VoiceSettings,
} from './voices'

/** Longer tracks stream: decoded, a minute of stereo sound takes about 20 MB. */
export const MAX_DECODED_SECONDS = 300
/** A volume changed on something playing gets there over this time, without a jump. */
export const VOLUME_RAMP_SECONDS = 0.3

/** How fast an intro stops when the GM gives the encounter up. */
const CUT_SECONDS = 0.5
const PLAY_ONCE = { loop: false, loopStart: 0, loopEnd: null, pauses: null }

export type AudioLevels = {
  /** 0–100, as in the battle's audio settings. */
  master: number
  music: number
  ambient: number
  sfx: number
  muted: boolean
}

/** A media element playing through the music channel; release() fades it out and lets go. */
export type AttachedSound = { release: (fadeSeconds: number) => void }

export type AudioEngine = {
  /** Call from a click: browsers only let a page make sound after a user gesture. */
  unlock: () => void
  setLevels: (levels: AudioLevels) => void
  /**
   * The music that should be playing (null: silence). A new run crossfades over its own fade,
   * once its file is ready; the same run only takes on its new settings.
   */
  setMusic: (music: PlayingMusic | null) => void
  /**
   * The intro of an encounter: it starts at once and in full, while what was playing leaves over
   * its fade. The music set meanwhile starts, in full, the instant it ends. Call it before
   * setMusic. null: no intro, or it is over.
   */
  setIntro: (intro: PlayingIntro | null) => void
  /** Decodes tracks about to be needed, so they start on time. Replaces the previous ones. */
  preload: (assetIds: readonly string[]) => void
  /** The ambient sounds that should be playing: each comes and goes with its own fade. */
  setAmbient: (instances: readonly AmbientInstance[]) => void
  /**
   * Routes a playing element (a scene's video, with its sound on) through the music channel:
   * volume, mute and blackout apply to it as to the music. It rises over `fade` seconds.
   */
  attachElement: (element: HTMLMediaElement, fade: number) => AttachedSound
  /** The blackout with audio: music and ambient sounds sink to silence, or come back. */
  setSilenced: (silenced: boolean, seconds: number) => void
  /** Plays a sound effect once (ignored until unlocked, so nothing piles up). */
  playSfx: (assetId: string, volume?: number) => void
  dispose: () => void
}

/** Volume sliders feel linear when the gain follows the square of the value. */
const toGain = (value: number) => (Math.min(Math.max(value, 0), 100) / 100) ** 2

type Deps = {
  readBlob: (assetId: string) => Promise<Blob | undefined>
  context?: AudioContext
  /** The element a long track streams from (tests pass a fake). */
  createElement?: (url: string) => HTMLAudioElement
}

/** A background sound on its way in, playing, or leaving. */
type Player = {
  update: (sound: PlayingMusic | AmbientInstance) => void
  leave: (seconds: number) => void
}

const settingsOf = (sound: PlayingMusic | AmbientInstance): VoiceSettings => ({
  loop: sound.loop,
  loopStart: sound.loopStart,
  loopEnd: sound.loopEnd,
  pauses: 'pauses' in sound ? sound.pauses : null,
})

/**
 * Plays the Display's sound through Web Audio:
 *
 *   music tracks ─┐
 *   video sound ──┴─ music ──┐
 *   ambient sounds ─ ambient ┴─ silence (blackout) ─┐
 *                                     effects (sfx) ─┴─ master (volume, mute) ─ speakers
 *
 * It is told what should be playing and gets there; it decides nothing.
 */
export function createAudioEngine({
  readBlob,
  context = new AudioContext(),
  createElement = (url) => new Audio(url),
}: Deps): AudioEngine {
  const master = context.createGain()
  const silence = context.createGain()
  const musicChannel = context.createGain()
  const ambientChannel = context.createGain()
  const sfx = context.createGain()
  musicChannel.connect(silence)
  ambientChannel.connect(silence)
  silence.connect(master)
  sfx.connect(master)
  master.connect(context.destination)

  const effects = new Map<string, Promise<AudioBuffer | null>>()
  /** Decoded tracks, shared by the copies of a sound and dropped with the last of them. */
  const tracks = new Map<string, { buffer: Promise<AudioBuffer | null>; users: number }>()
  const attached = new Set<HTMLMediaElement>()
  const streams = new Set<HTMLAudioElement>()
  let disposed = false

  /** Ramps a gain to `to` over `seconds`, from now; 0 s jumps. */
  const ramp = (param: AudioParam, to: number, seconds: number) => {
    const now = context.currentTime
    param.cancelScheduledValues(now)
    param.setValueAtTime(param.value, now)
    if (seconds <= 0) param.setValueAtTime(to, now)
    else param.linearRampToValueAtTime(to, now + seconds)
  }

  const play = (element: HTMLMediaElement) => {
    // Rejected until unlocked (or by a test double): unlock() starts it.
    Promise.resolve(element.play()).catch(() => {})
  }

  const decode = (assetId: string): Promise<AudioBuffer | null> =>
    readBlob(assetId)
      .then((blob) => (blob ? blob.arrayBuffer() : null))
      .then((data) => (data ? context.decodeAudioData(data) : null))
      .catch((error: unknown) => {
        console.error('Could not decode sound', assetId, error)
        return null
      })

  /** A decoded track, kept until everyone who holds it lets go. */
  const hold = (assetId: string) => {
    const entry = tracks.get(assetId) ?? { buffer: decode(assetId), users: 0 }
    tracks.set(assetId, entry)
    entry.users += 1
    const close = () => {
      entry.users -= 1
      if (entry.users === 0) tracks.delete(assetId)
    }
    return { entry, close }
  }

  /** Opens a track, in memory or streamed; null when its file is gone or unreadable. */
  const open = async (
    sound: PlayingMusic | AmbientInstance,
    output: AudioNode,
    random: () => number,
  ): Promise<{ voice: Voice; close: () => void } | null> => {
    const { assetId, durationSeconds } = sound
    if (durationSeconds !== null && durationSeconds > MAX_DECODED_SECONDS) {
      const blob = await readBlob(assetId).catch(() => undefined)
      if (!blob) return null
      const url = URL.createObjectURL(blob)
      const element = createElement(url)
      streams.add(element)
      context.createMediaElementSource(element).connect(output)
      const voice = createVoice(
        streamDeck(element, durationSeconds, () => context.currentTime),
        settingsOf(sound),
        random,
      )
      return {
        voice,
        close: () => {
          streams.delete(element)
          URL.revokeObjectURL(url)
        },
      }
    }
    const { entry, close } = hold(assetId)
    const buffer = await entry.buffer
    if (!buffer) {
      close()
      return null
    }
    return {
      voice: createVoice(bufferDeck(context, buffer, output), settingsOf(sound), random),
      close,
    }
  }

  /**
   * Loads a sound and starts it; `onReady` then, or when it turns out to be unplayable. It fades
   * in, unless `at` says when it must be heard, in full.
   */
  const start = (
    first: PlayingMusic | AmbientInstance,
    channel: AudioNode,
    onReady: (playable: boolean) => void = () => {},
    at?: number,
  ): Player => {
    let sound = first
    let left = false
    let opened: Awaited<ReturnType<typeof open>> = null
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(channel)
    const [offset, seed] = 'offset' in first ? [first.offset, first.seed] : [0, 0]

    void open(first, gain, seededRandom(seed)).then((result) => {
      if (left || disposed) {
        result?.voice.stop()
        result?.close()
        return
      }
      opened = result
      if (opened) {
        opened.voice.update(settingsOf(sound))
        opened.voice.start(offset, at)
        ramp(gain.gain, toGain(sound.volume), at === undefined ? sound.fadeSeconds : 0)
      }
      onReady(opened !== null)
    })

    return {
      update(next) {
        if (next.volume !== sound.volume && opened) {
          ramp(gain.gain, toGain(next.volume), VOLUME_RAMP_SECONDS)
        }
        sound = next
        opened?.voice.update(settingsOf(next))
      },
      leave(seconds) {
        left = true
        ramp(gain.gain, 0, seconds)
        const leaving = opened
        setTimeout(
          () => {
            leaving?.voice.stop()
            leaving?.close()
            gain.disconnect()
          },
          Math.max(seconds, 0) * 1000 + 100,
        )
      },
    }
  }

  let music: { run: number; fade: number; player: Player; ready: boolean } | null = null
  /** Tracks still heard while the one that replaces them loads. */
  let replaced: Player[] = []
  const ambient = new Map<string, { fade: number; player: Player }>()
  let intro: { run: number; endsAt: Promise<number | undefined>; player: Player } | null = null
  let preloaded: (() => void)[] = []

  /** Everything still heard leaves, once what takes over is ready. */
  const dismiss = (fade: number) => {
    for (const old of replaced.splice(0)) old.leave(fade)
  }

  /** The music after the intro: nobody hears it before, so what it replaces just goes. */
  const queue = (next: PlayingMusic, { endsAt }: NonNullable<typeof intro>) => {
    music?.player.leave(0)
    let player: Player | null = null
    let latest = next
    let left: number | null = null
    void endsAt.then((at) => {
      if (left !== null || disposed) return
      player = start(latest, musicChannel, undefined, at ?? context.currentTime)
    })
    music = {
      run: next.run,
      fade: next.fadeSeconds,
      ready: true,
      player: {
        update(sound) {
          latest = sound as PlayingMusic
          player?.update(sound)
        },
        leave(seconds) {
          left = seconds
          player?.leave(seconds)
        },
      },
    }
  }

  return {
    unlock() {
      void context.resume().then(() => {
        for (const element of [...attached, ...streams]) play(element)
      })
    },

    setLevels(levels) {
      const now = context.currentTime
      // Short ramps: no clicks when a slider moves.
      const set = (node: GainNode, to: number) => node.gain.setTargetAtTime(to, now, 0.05)
      set(musicChannel, toGain(levels.music))
      set(ambientChannel, toGain(levels.ambient))
      set(sfx, toGain(levels.sfx))
      set(master, levels.muted ? 0 : toGain(levels.master))
    },

    setIntro(next) {
      if (next?.run === intro?.run) return
      if (!next) {
        // Over (it has already stopped by itself), or cut short with the encounter.
        intro?.player.leave(CUT_SECONDS)
        intro = null
        return
      }
      intro?.player.leave(0)
      if (music?.ready) replaced.push(music.player)
      else music?.player.leave(0)
      music = null
      let settle: (at: number | undefined) => void = () => {}
      const endsAt = new Promise<number | undefined>((resolve) => (settle = resolve))
      // A screen opened halfway joins in where the intro is.
      const late = (Date.now() - next.startedAt) / 1000
      const offset = late > 1 ? Math.min(late / next.durationSeconds, 1) : 0
      const sound = { ...next, ...PLAY_ONCE, linkId: null, id: '', offset, seed: 0 }
      const player = start(
        sound,
        musicChannel,
        (playable) => {
          dismiss(next.fadeSeconds)
          settle(playable ? context.currentTime + next.durationSeconds * (1 - offset) : undefined)
        },
        0,
      )
      intro = { run: next.run, endsAt, player }
    },

    preload(assetIds) {
      const next = assetIds.map((id) => hold(id).close)
      for (const close of preloaded) close()
      preloaded = next
    },

    setMusic(next) {
      if (next && music?.run === next.run) {
        music.fade = next.fadeSeconds
        music.player.update(next)
        return
      }
      if (!next) {
        if (music) for (const player of [...replaced, music.player]) player.leave(music.fade)
        music = null
        replaced = []
        return
      }
      if (intro) return queue(next, intro)
      if (music?.ready) replaced.push(music.player)
      else music?.player.leave(0) // changed again while loading: never heard
      const player = start(next, musicChannel, () => {
        dismiss(next.fadeSeconds)
        if (music?.run === next.run) music.ready = true
      })
      music = { run: next.run, fade: next.fadeSeconds, player, ready: false }
    },

    setAmbient(instances) {
      const wanted = new Set(instances.map((i) => i.id))
      for (const [id, { player, fade }] of ambient) {
        if (wanted.has(id)) continue
        player.leave(fade)
        ambient.delete(id)
      }
      for (const instance of instances) {
        const known = ambient.get(instance.id)
        known?.player.update(instance)
        const player = known?.player ?? start(instance, ambientChannel)
        ambient.set(instance.id, { fade: instance.fadeSeconds, player })
      }
    },

    attachElement(element, fade) {
      const gain = context.createGain()
      gain.gain.value = 0
      context.createMediaElementSource(element).connect(gain)
      gain.connect(musicChannel)
      attached.add(element)
      ramp(gain.gain, 1, fade)
      play(element)
      let released = false
      return {
        release(fadeSeconds) {
          if (released) return
          released = true
          ramp(gain.gain, 0, fadeSeconds)
          setTimeout(
            () => {
              attached.delete(element)
              gain.disconnect()
            },
            Math.max(fadeSeconds, 0) * 1000 + 100,
          )
        },
      }
    },

    setSilenced(silenced, seconds) {
      ramp(silence.gain, silenced ? 0 : 1, seconds)
    },

    playSfx(assetId: AssetId, volume = 100) {
      if (context.state !== 'running') return
      const effect = effects.get(assetId) ?? decode(assetId)
      effects.set(assetId, effect)
      void effect.then((buffer) => {
        if (!buffer || disposed) return
        const source = context.createBufferSource()
        source.buffer = buffer
        const gain = context.createGain()
        gain.gain.value = toGain(volume)
        source.connect(gain)
        gain.connect(sfx)
        source.start()
      })
    },

    dispose() {
      disposed = true
      for (const element of streams) element.pause()
      void context.close()
    },
  }
}
