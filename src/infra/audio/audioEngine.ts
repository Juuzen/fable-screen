/** The fade used when nothing says otherwise (battle music). */
export const DEFAULT_MUSIC_FADE_SECONDS = 1.5

export type AudioLevels = {
  /** 0–100, as in the battle's audio settings. */
  music: number
  sfx: number
  muted: boolean
}

export type MusicOptions = {
  /** A fanfare plays once; music loops. */
  loop?: boolean
  /**
   * The track's one fade, in seconds: it rises over it, and the track it replaces sinks over it
   * too. When silence follows, the track leaves with this same fade.
   */
  fade?: number
}

/** A media element playing through the music channel; release() fades it out and lets go. */
export type AttachedSound = { release: (fadeSeconds: number) => void }

export type AudioEngine = {
  /** Call from a click: browsers only let a page make sound after a user gesture. */
  unlock: () => void
  setLevels: (levels: AudioLevels) => void
  /**
   * Moves the music to a track (null: silence). The same track keeps playing, taking on the
   * new fade.
   */
  playMusic: (assetId: string | null, options?: MusicOptions) => void
  /**
   * Routes a playing element (a scene's video, with its sound on) through the music channel:
   * volume, mute and blackout apply to it as to the music. It rises over `fade` seconds.
   */
  attachElement: (element: HTMLMediaElement, fade: number) => AttachedSound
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
  /** How this track leaves when silence follows. */
  fade: number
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

  const startTrack = async (assetId: string, loop: boolean, fade: number, ticket: number) => {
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
    const track: Track = { assetId, element, gain, url, fade }
    current = track
    ramp(gain.gain, 1, fade)
    play(element)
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
    playMusic(assetId, { loop = true, fade = DEFAULT_MUSIC_FADE_SECONDS } = {}) {
      if (assetId === wanted) {
        if (current) {
          current.element.loop = loop
          current.fade = fade
        }
        return
      }
      wanted = assetId
      request += 1
      const leaving = current
      current = null
      if (leaving) stopTrack(leaving, assetId === null ? leaving.fade : fade)
      if (assetId !== null) void startTrack(assetId, loop, fade, request)
    },
    attachElement(element, fade) {
      const gain = context.createGain()
      gain.gain.value = 0
      context.createMediaElementSource(element).connect(gain)
      gain.connect(music)
      attached.add(element)
      ramp(gain.gain, 1, fade)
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
