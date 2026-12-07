/** Fades used when nothing says otherwise (battle music without a scene on air). */
export const CROSSFADE_SECONDS = 1.5

export type AudioLevels = {
  /** 0–100, as in the battle's audio settings. */
  music: number
  sfx: number
  muted: boolean
}

/**
 * How a track comes and goes, in seconds. `fadeIn` rises from silence, `fadeOut` sinks into
 * silence (remembered with the track: the scene that leaves decides how it leaves),
 * `crossfade` overlaps two tracks. A crossfade of 0 means one after the other: the old track
 * fades out, then the new one fades in.
 */
export type MusicTimings = { fadeIn: number; fadeOut: number; crossfade: number }

export const DEFAULT_MUSIC_TIMINGS: MusicTimings = {
  fadeIn: CROSSFADE_SECONDS,
  fadeOut: CROSSFADE_SECONDS,
  crossfade: CROSSFADE_SECONDS,
}

export type MusicOptions = Partial<MusicTimings> & {
  /** A fanfare plays once; music loops. */
  loop?: boolean
}

/** A media element playing through the music channel; release() fades it out and lets go. */
export type AttachedSound = { release: (fadeSeconds: number) => void }

export type AudioEngine = {
  /** Call from a click: browsers only let a page make sound after a user gesture. */
  unlock: () => void
  setLevels: (levels: AudioLevels) => void
  /**
   * Moves the music to a track (null: silence) with the given fades. The same track keeps
   * playing, taking on the new fade out.
   */
  playMusic: (assetId: string | null, options?: MusicOptions) => void
  /**
   * Routes a playing element (a scene's video, with its sound on) through the music channel:
   * volume, mute and blackout apply to it as to the music. It rises over `fadeIn` seconds.
   */
  attachElement: (element: HTMLMediaElement, fadeIn: number) => AttachedSound
  /** The blackout with audio: the music channel sinks to silence, or comes back. */
  setSilenced: (silenced: boolean, seconds: number) => void
  /** Plays a sound effect once (ignored until unlocked, so nothing piles up). */
  playSfx: (assetId: string) => void
  dispose: () => void
}

type Track = {
  assetId: string
  element: HTMLAudioElement
  gain: GainNode
  url: string
  /** How this track leaves when the music goes silent or (crossfade 0) gives way. */
  fadeOut: number
}

/** Volume sliders feel linear when the gain follows the square of the value. */
const toGain = (value: number) => (Math.min(Math.max(value, 0), 100) / 100) ** 2

type Deps = {
  readBlob: (assetId: string) => Promise<Blob | undefined>
  context?: AudioContext
  /** The element a track streams from (tests pass a fake). */
  createElement?: (url: string) => HTMLAudioElement
}

/**
 * Plays the Display's music and sound effects through Web Audio:
 *
 *   track gains ─┐
 *   video sound ─┴─ music ─ silence (blackout) ─┐
 *                                 effects (sfx) ─┴─ master (mute) ─ speakers
 *
 * Music streams from an <audio> element (long files, looping); effects are decoded once and
 * replayed from memory.
 */
export function createAudioEngine({
  readBlob,
  context = new AudioContext(),
  createElement = (url) => new Audio(url),
}: Deps): AudioEngine {
  const master = context.createGain()
  const music = context.createGain()
  const silence = context.createGain()
  const sfx = context.createGain()
  music.connect(silence)
  silence.connect(master)
  sfx.connect(master)
  master.connect(context.destination)

  const buffers = new Map<string, Promise<AudioBuffer | null>>()
  const attached = new Set<HTMLMediaElement>()
  let current: Track | null = null
  let wanted: string | null = null
  /** Grows with every track change: a file that finishes loading late knows it is stale. */
  let request = 0
  let disposed = false

  /** Ramps a gain to `to` over `seconds`, starting at `at` (default now); 0 s jumps. */
  const ramp = (param: AudioParam, to: number, seconds: number, at = context.currentTime) => {
    const now = context.currentTime
    param.cancelScheduledValues(now)
    param.setValueAtTime(param.value, now)
    if (seconds <= 0) {
      param.setValueAtTime(to, Math.max(at, now))
      return
    }
    if (at > now) param.setValueAtTime(param.value, at)
    param.linearRampToValueAtTime(to, Math.max(at, now) + seconds)
  }

  const play = (element: HTMLMediaElement) => {
    // Rejected until unlocked (or by a test double): unlock() starts it.
    Promise.resolve(element.play()).catch(() => {})
  }

  const stopTrack = (track: Track, seconds: number) => {
    ramp(track.gain.gain, 0, seconds)
    window.setTimeout(
      () => {
        track.element.pause()
        track.element.removeAttribute('src')
        track.gain.disconnect()
        URL.revokeObjectURL(track.url)
      },
      Math.max(seconds, 0) * 1000 + 100,
    )
  }

  const startTrack = async (
    assetId: string,
    loop: boolean,
    timings: MusicTimings,
    start: { at: number; fade: number },
    ticket: number,
  ) => {
    const blob = await readBlob(assetId).catch(() => undefined)
    // Changed again (or closed) while the file was loading: that request is stale.
    if (disposed || ticket !== request || !blob) return
    const url = URL.createObjectURL(blob)
    const element = createElement(url)
    element.loop = loop
    const gain = context.createGain()
    gain.gain.value = 0
    context.createMediaElementSource(element).connect(gain)
    gain.connect(music)
    const track: Track = { assetId, element, gain, url, fadeOut: timings.fadeOut }
    current = track
    ramp(gain.gain, 1, start.fade, start.at)
    const delay = (start.at - context.currentTime) * 1000
    if (delay <= 0) play(element)
    else window.setTimeout(() => current === track && play(element), delay)
  }

  const decode = (assetId: string) => {
    let buffer = buffers.get(assetId)
    if (!buffer) {
      buffer = readBlob(assetId)
        .then((blob) => (blob ? blob.arrayBuffer() : null))
        .then((data) => (data ? context.decodeAudioData(data) : null))
        .catch((error: unknown) => {
          console.error('Could not decode sound', assetId, error)
          return null
        })
      buffers.set(assetId, buffer)
    }
    return buffer
  }

  return {
    unlock() {
      void context.resume().then(() => {
        if (current) play(current.element)
        for (const element of attached) play(element)
      })
    },
    setLevels(levels) {
      const now = context.currentTime
      // Short ramps: no clicks when a slider moves.
      music.gain.setTargetAtTime(toGain(levels.music), now, 0.05)
      sfx.gain.setTargetAtTime(toGain(levels.sfx), now, 0.05)
      master.gain.setTargetAtTime(levels.muted ? 0 : 1, now, 0.05)
    },
    playMusic(assetId, { loop = true, ...given } = {}) {
      const timings = { ...DEFAULT_MUSIC_TIMINGS, ...given }
      if (assetId === wanted) {
        if (current) {
          current.element.loop = loop
          current.fadeOut = timings.fadeOut
        }
        return
      }
      wanted = assetId
      request += 1
      const now = context.currentTime
      const leaving = current
      current = null

      // How the old track leaves decides when and how fast the new one comes in.
      let start = { at: now, fade: timings.fadeIn }
      if (leaving) {
        if (assetId !== null && timings.crossfade > 0) {
          stopTrack(leaving, timings.crossfade)
          start = { at: now, fade: timings.crossfade }
        } else {
          stopTrack(leaving, leaving.fadeOut)
          start = { at: now + leaving.fadeOut, fade: timings.fadeIn }
        }
      }
      if (assetId !== null) void startTrack(assetId, loop, timings, start, request)
    },
    attachElement(element, fadeIn) {
      const gain = context.createGain()
      gain.gain.value = 0
      context.createMediaElementSource(element).connect(gain)
      gain.connect(music)
      attached.add(element)
      ramp(gain.gain, 1, fadeIn)
      play(element)
      let released = false
      return {
        release(fadeSeconds) {
          if (released) return
          released = true
          ramp(gain.gain, 0, fadeSeconds)
          window.setTimeout(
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
    playSfx(assetId) {
      if (context.state !== 'running') return
      void decode(assetId).then((buffer) => {
        if (!buffer || disposed) return
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(sfx)
        source.start()
      })
    },
    dispose() {
      disposed = true
      current?.element.pause()
      void context.close()
    },
  }
}
