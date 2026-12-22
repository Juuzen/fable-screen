import type { Pauses } from '@/domain'

/** How a background track plays now; every field may change while it does. */
export type VoiceSettings = {
  loop: boolean
  loopStart: number
  loopEnd: number | null
  /** Plays once, then again after a random pause: `loop` does not count. */
  pauses: Pauses | null
}

/** One background sound, silent or not: volume and fades are the caller's gain. */
export type Voice = {
  /**
   * `offset`: where it starts, as a fraction of the track. `at`: when, in the context's clock;
   * now if left out or past.
   */
  start: (offset: number, at?: number) => void
  update: (settings: VoiceSettings) => void
  stop: () => void
}

/** Same seed, same pauses (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pauseMs = ({ min, max }: Pauses, random: () => number) =>
  (min + random() * (max - min)) * 1000

/** The loop region inside a track of this length; the whole of it when the points make none. */
export function loopRegion({ loopStart, loopEnd }: VoiceSettings, duration: number) {
  const end = loopEnd === null ? duration : Math.min(loopEnd, duration)
  return loopStart < end ? { start: loopStart, end } : { start: 0, end: duration }
}

export type LoopRegion = { start: number; end: number }

/** Where the sound comes from: one pass at a time, repeating between two points if asked. */
export type Deck = {
  duration: number
  /** Starts a pass from a position; `onEnded` when it gets to the end by itself. */
  play: (seconds: number, onEnded: () => void, at?: number) => void
  /** null = the pass ends at the end of the file. */
  setLoop: (region: LoopRegion | null) => void
  stop: () => void
}

/** Drives a deck: loops, or plays with random pauses, following changes while it plays. */
export function createVoice(deck: Deck, initial: VoiceSettings, random: () => number): Voice {
  let settings = initial
  let pause: ReturnType<typeof setTimeout> | null = null

  const applyLoop = () =>
    deck.setLoop(
      settings.loop && settings.pauses === null ? loopRegion(settings, deck.duration) : null,
    )
  const pass = (seconds: number, at?: number) => {
    pause = null
    applyLoop()
    const onEnded = () => {
      if (settings.pauses) wait(pauseMs(settings.pauses, random))
    }
    deck.play(seconds, onEnded, at)
  }
  const wait = (ms: number) => {
    pause = setTimeout(() => pass(0), ms)
  }

  return {
    start(offset, at) {
      if (settings.pauses && offset > 0) wait(offset * settings.pauses.max * 1000)
      else pass(offset * loopRegion(settings, deck.duration).end, at)
    },
    update(next) {
      settings = next
      if (pause === null) return applyLoop()
      if (next.pauses !== null) return
      // The pauses were switched off during one: the track comes back now.
      clearTimeout(pause)
      pass(0)
    },
    stop() {
      if (pause !== null) clearTimeout(pause)
      deck.stop()
    },
  }
}

/** Decoded in memory: loop points exact to the sample, no gap when it repeats. */
export function bufferDeck(context: AudioContext, buffer: AudioBuffer, output: AudioNode): Deck {
  let source: AudioBufferSourceNode | null = null
  let region: LoopRegion | null = null
  const setLoop = () => {
    if (!source) return
    source.loop = region !== null
    source.loopStart = region?.start ?? 0
    source.loopEnd = region?.end ?? 0
  }
  return {
    duration: buffer.duration,
    play(seconds, onEnded, at = 0) {
      const node = context.createBufferSource()
      source = node
      node.buffer = buffer
      setLoop()
      node.connect(output)
      node.onended = () => {
        if (source !== node) return
        source = null
        onEnded()
      }
      node.start(at, seconds)
    },
    setLoop(next) {
      region = next
      setLoop()
    },
    stop() {
      const node = source
      source = null
      node?.stop()
    },
  }
}

/** How often a streamed track is checked against its loop end. */
const LOOP_CHECK_MS = 50

/** Streamed from the file, for tracks too long to hold in memory; its loops may have a tiny gap. */
export function streamDeck(element: HTMLAudioElement, duration: number, now: () => number): Deck {
  let region: LoopRegion | null = null
  let ended: () => void = () => {}
  const play = () => void Promise.resolve(element.play()).catch(() => {}) // until unlocked
  let waiting: ReturnType<typeof setTimeout> | null = null
  const timer = setInterval(() => {
    if (region && region.end < duration && element.currentTime >= region.end) {
      element.currentTime = region.start
    }
  }, LOOP_CHECK_MS)
  element.addEventListener('ended', () => {
    if (!region) return ended()
    element.currentTime = region.start
    play()
  })
  return {
    duration,
    play(seconds, onEnded, at = 0) {
      ended = onEnded
      element.currentTime = seconds
      const wait = at - now()
      if (wait > 0) waiting = setTimeout(play, wait * 1000)
      else play()
    },
    setLoop(next) {
      region = next
    },
    stop() {
      clearInterval(timer)
      if (waiting !== null) clearTimeout(waiting)
      element.pause()
      element.removeAttribute('src')
    },
  }
}
