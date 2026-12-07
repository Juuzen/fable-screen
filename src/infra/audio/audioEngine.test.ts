import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAudioEngine } from './audioEngine'

/** An AudioParam that records its automation, so a test can read the fades. */
class FakeParam {
  value: number
  events: [string, number, number][] = []
  constructor(value = 1) {
    this.value = value
  }
  cancelScheduledValues(time: number) {
    this.events = this.events.filter(([, , at]) => at < time)
  }
  setValueAtTime(value: number, time: number) {
    this.events.push(['set', value, time])
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.events.push(['ramp', value, time])
  }
  setTargetAtTime(value: number, time: number) {
    this.events.push(['target', value, time])
  }
  /** The last ramp: where it goes and when it gets there. */
  get lastRamp() {
    return this.events.findLast(([kind]) => kind === 'ramp') ?? null
  }
}

type FakeGain = { gain: FakeParam; connect: ReturnType<typeof vi.fn>; disconnect: () => void }

function fakeContext() {
  const gains: FakeGain[] = []
  const context = {
    currentTime: 10,
    state: 'running',
    destination: {},
    createGain() {
      const gain: FakeGain = {
        gain: new FakeParam(),
        connect: vi.fn<() => void>(),
        disconnect: vi.fn<() => void>(),
      }
      gains.push(gain)
      return gain
    },
    createMediaElementSource: () => ({ connect: vi.fn<() => void>() }),
    createBufferSource: () => ({
      connect: vi.fn<() => void>(),
      start: vi.fn<() => void>(),
      buffer: null,
    }),
    decodeAudioData: vi.fn<() => void>(),
    resume: () => Promise.resolve(),
    close: () => Promise.resolve(),
  }
  return { context, gains }
}

type FakeElement = {
  url: string
  loop: boolean
  play: ReturnType<typeof vi.fn>
  pause: ReturnType<typeof vi.fn>
  removeAttribute: ReturnType<typeof vi.fn>
}

function setup() {
  const { context, gains } = fakeContext()
  const elements: FakeElement[] = []
  const engine = createAudioEngine({
    readBlob: async () => new Blob(['x']),
    context: context as unknown as AudioContext,
    createElement: (url) => {
      const element: FakeElement = {
        url,
        loop: false,
        play: vi.fn<() => Promise<void>>(() => Promise.resolve()),
        pause: vi.fn<() => void>(),
        removeAttribute: vi.fn<() => void>(),
      }
      elements.push(element)
      return element as unknown as HTMLAudioElement
    },
  })
  // master, music, silence, sfx are the first four gains; tracks come after.
  const [, , silence] = gains
  const trackGain = (n: number) => gains[4 + n]!.gain
  return { engine, context, elements, trackGain, silence: silence!.gain }
}

const flush = () => vi.advanceTimersByTimeAsync(0)
const timings = { fadeIn: 2, fadeOut: 3, crossfade: 4 }

describe('audio engine: scene music', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    URL.createObjectURL = vi.fn<() => string>(() => 'blob:track')
    URL.revokeObjectURL = vi.fn<() => void>()
  })
  afterEach(() => vi.useRealTimers())

  it('rises from silence over the fade in', async () => {
    const { engine, elements, trackGain } = setup()
    engine.playMusic('a', timings)
    await flush()
    expect(elements).toHaveLength(1)
    expect(elements[0]!.loop).toBe(true)
    expect(elements[0]!.play).toHaveBeenCalled()
    expect(trackGain(0).lastRamp).toEqual(['ramp', 1, 12])
  })

  it('sinks into silence over the fade out of the track that leaves', async () => {
    const { engine, elements, trackGain } = setup()
    engine.playMusic('a', timings)
    await flush()
    engine.playMusic(null, { fadeIn: 9, fadeOut: 9, crossfade: 9 })
    expect(trackGain(0).lastRamp).toEqual(['ramp', 0, 13])
    await vi.advanceTimersByTimeAsync(3100)
    expect(elements[0]!.pause).toHaveBeenCalled()
  })

  it('overlaps two tracks for the crossfade', async () => {
    const { engine, elements, trackGain } = setup()
    engine.playMusic('a', timings)
    await flush()
    engine.playMusic('b', timings)
    await flush()
    expect(elements).toHaveLength(2)
    expect(trackGain(0).lastRamp).toEqual(['ramp', 0, 14])
    expect(trackGain(1).lastRamp).toEqual(['ramp', 1, 14])
    expect(elements[1]!.play).toHaveBeenCalled()
  })

  it('with no crossfade, the old track fades out, then the new one fades in', async () => {
    const { engine, elements, trackGain } = setup()
    engine.playMusic('a', timings)
    await flush()
    engine.playMusic('b', { ...timings, crossfade: 0 })
    await flush()
    expect(trackGain(0).lastRamp).toEqual(['ramp', 0, 13])
    // Silent until the old one is gone (at 13 s), then 2 s of fade in.
    expect(trackGain(1).events).toContainEqual(['set', 0, 13])
    expect(trackGain(1).lastRamp).toEqual(['ramp', 1, 15])
    expect(elements[1]!.play).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(3000)
    expect(elements[1]!.play).toHaveBeenCalled()
  })

  it('keeps the same track playing, taking on the new fade out', async () => {
    const { engine, elements, trackGain } = setup()
    engine.playMusic('a', timings)
    await flush()
    engine.playMusic('a', { ...timings, fadeOut: 6 })
    await flush()
    expect(elements).toHaveLength(1)
    engine.playMusic(null)
    expect(trackGain(0).lastRamp).toEqual(['ramp', 0, 16])
  })

  it('ignores a file that finishes loading after the music moved on', async () => {
    const { engine, elements } = setup()
    engine.playMusic('a', timings)
    engine.playMusic('b', timings)
    await flush()
    expect(elements).toHaveLength(1)
    engine.playMusic(null)
    engine.playMusic('c', timings)
    engine.playMusic(null)
    await flush()
    expect(elements).toHaveLength(1)
  })

  it('a fanfare plays once', async () => {
    const { engine, elements } = setup()
    engine.playMusic('fanfare', { loop: false })
    await flush()
    expect(elements[0]!.loop).toBe(false)
  })
})

describe('audio engine: video sound and blackout', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('routes a video through the music channel, fading in and out', async () => {
    const { engine, trackGain } = setup()
    const video = {
      play: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    } as unknown as HTMLMediaElement
    const sound = engine.attachElement(video, 2)
    expect(video.play).toHaveBeenCalled()
    expect(trackGain(0).lastRamp).toEqual(['ramp', 1, 12])
    sound.release(1)
    sound.release(5) // once is enough
    expect(trackGain(0).lastRamp).toEqual(['ramp', 0, 11])
  })

  it('silences the music channel for the blackout, and brings it back', () => {
    const { engine, silence } = setup()
    engine.setSilenced(true, 0.8)
    expect(silence.lastRamp).toEqual(['ramp', 0, 10.8])
    engine.setSilenced(false, 0.8)
    expect(silence.lastRamp).toEqual(['ramp', 1, 10.8])
  })
})
