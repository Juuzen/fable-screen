import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AmbientInstance, PlayingMusic } from '@/domain'

import { createAudioEngine, MAX_DECODED_SECONDS } from './audioEngine'
import { loopRegion, seededRandom } from './voices'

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

type FakeSource = {
  buffer: { duration: number; id: string } | null
  loop: boolean
  loopStart: number
  loopEnd: number
  onended: (() => void) | null
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

function setup() {
  const gains: { gain: FakeParam }[] = []
  const sources: FakeSource[] = []
  const node = () => ({ connect: vi.fn<() => void>(), disconnect: vi.fn<() => void>() })
  const context = {
    currentTime: 10,
    state: 'running',
    destination: {},
    createGain() {
      const gain = { gain: new FakeParam(), ...node() }
      gains.push(gain)
      return gain
    },
    createMediaElementSource: node,
    createBufferSource() {
      const source = {
        ...node(),
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        onended: null,
        start: vi.fn<() => void>(),
        stop: vi.fn<() => void>(),
      }
      sources.push(source)
      return source
    },
    decodeAudioData: vi.fn<(data: ArrayBuffer) => Promise<unknown>>((data) =>
      Promise.resolve({ duration: 60, id: new TextDecoder().decode(data) }),
    ),
    resume: () => Promise.resolve(),
    close: () => Promise.resolve(),
  }
  const elements: { play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> }[] = []
  const engine = createAudioEngine({
    readBlob: async (id) => (id === 'gone' ? undefined : new Blob([id])),
    context: context as unknown as AudioContext,
    createElement: () => {
      const element = {
        currentTime: 0,
        play: vi.fn<() => Promise<void>>(() => Promise.resolve()),
        pause: vi.fn<() => void>(),
        removeAttribute: vi.fn<() => void>(),
        addEventListener: vi.fn<() => void>(),
      }
      elements.push(element)
      return element as unknown as HTMLAudioElement
    },
  })
  // master, silence, music, ambient, sfx are the first five gains; sounds come after.
  return {
    engine,
    context,
    sources,
    elements,
    silence: gains[1]!.gain,
    gain: (n: number) => gains[5 + n]!.gain,
  }
}

const flush = () => vi.advanceTimersByTimeAsync(0)

const settings = {
  linkId: null,
  volume: 100,
  loop: true,
  loopStart: 0,
  loopEnd: null,
  fadeSeconds: 3,
  durationSeconds: 60,
}
const music = (run: number, assetId: string, patch: Partial<PlayingMusic> = {}): PlayingMusic => ({
  ...settings,
  assetId,
  run,
  byDefault: true,
  startedAt: 0,
  ...patch,
})
const rain = (id: string, patch: Partial<AmbientInstance> = {}): AmbientInstance => ({
  ...settings,
  assetId: 'rain',
  id,
  offset: 0,
  seed: 7,
  pauses: null,
  ...patch,
})

beforeEach(() => {
  vi.useFakeTimers()
  URL.createObjectURL = vi.fn<() => string>(() => 'blob:track')
  URL.revokeObjectURL = vi.fn<() => void>()
})
afterEach(() => vi.useRealTimers())

describe('music', () => {
  it('rises over its fade, and leaves over it when silence follows', async () => {
    const { engine, sources, gain } = setup()
    engine.setMusic(music(1, 'a', { volume: 50 }))
    await flush()
    expect(sources[0]).toMatchObject({ loop: true, loopStart: 0, loopEnd: 60 })
    expect(sources[0]!.start).toHaveBeenCalledWith(0, 0)
    expect(gain(0).lastRamp).toEqual(['ramp', 0.25, 13])
    engine.setMusic(null)
    expect(gain(0).lastRamp).toEqual(['ramp', 0, 13])
    await vi.advanceTimersByTimeAsync(3100)
    expect(sources[0]!.stop).toHaveBeenCalled()
  })

  it('gives way over the fade of what comes in, once that is ready', async () => {
    const { engine, gain } = setup()
    engine.setMusic(music(1, 'a'))
    await flush()
    engine.setMusic(music(2, 'b', { fadeSeconds: 4 }))
    // Still loading: the first one is heard in full.
    expect(gain(0).lastRamp).toEqual(['ramp', 1, 13])
    await flush()
    expect(gain(0).lastRamp).toEqual(['ramp', 0, 14])
    expect(gain(1).lastRamp).toEqual(['ramp', 1, 14])
  })

  it('a fade of 0 is a cut', async () => {
    const { engine, gain } = setup()
    engine.setMusic(music(1, 'a'))
    await flush()
    engine.setMusic(music(2, 'b', { fadeSeconds: 0 }))
    await flush()
    expect(gain(0).events.at(-1)).toEqual(['set', 0, 10])
    expect(gain(1).events.at(-1)).toEqual(['set', 1, 10])
  })

  it('the same run goes on, taking its new volume and loop points', async () => {
    const { engine, sources, gain } = setup()
    engine.setMusic(music(1, 'a'))
    await flush()
    engine.setMusic(music(1, 'a', { volume: 10, loopStart: 5, loopEnd: 20 }))
    expect(sources).toHaveLength(1)
    expect(sources[0]).toMatchObject({ loop: true, loopStart: 5, loopEnd: 20 })
    expect(gain(0).lastRamp?.[1]).toBeCloseTo(0.01)
  })

  it('a track replaced while loading is never heard', async () => {
    const { engine, sources } = setup()
    engine.setMusic(music(1, 'a'))
    engine.setMusic(music(2, 'b'))
    await flush()
    expect(sources.map((s) => s.buffer?.id)).toEqual(['b'])
    engine.setMusic(music(3, 'c'))
    engine.setMusic(null)
    await flush()
    expect(sources).toHaveLength(1)
  })

  it('a missing file ends the music before it', async () => {
    const { engine, gain } = setup()
    engine.setMusic(music(1, 'a'))
    await flush()
    engine.setMusic(music(2, 'gone'))
    await flush()
    expect(gain(0).lastRamp).toEqual(['ramp', 0, 13])
  })

  it('streams tracks too long to hold in memory', async () => {
    const { engine, context, elements } = setup()
    engine.setMusic(music(1, 'a', { durationSeconds: MAX_DECODED_SECONDS + 1 }))
    await flush()
    expect(context.decodeAudioData).not.toHaveBeenCalled()
    expect(elements[0]!.play).toHaveBeenCalled()
    engine.setMusic(null)
    await vi.advanceTimersByTimeAsync(3100)
    expect(elements[0]!.pause).toHaveBeenCalled()
  })
})

describe('the intro of an encounter', () => {
  const intro = (run: number) => ({
    assetId: 'horn',
    volume: 100,
    fadeSeconds: 2,
    durationSeconds: 8,
    run,
    startedAt: Date.now(),
  })

  it('starts in full while the music before it fades, and hands over without a gap', async () => {
    const { engine, sources, gain } = setup()
    engine.setMusic(music(1, 'a'))
    await flush()
    engine.setIntro(intro(2))
    engine.setMusic(music(3, 'war'))
    await flush()
    expect(sources.map((s) => s.buffer?.id)).toEqual(['a', 'horn', 'war'])
    expect(gain(0).lastRamp).toEqual(['ramp', 0, 12])
    expect(gain(1).events.at(-1)).toEqual(['set', 1, 10])
    expect(sources[1]).toMatchObject({ loop: false })
    // Scheduled for the instant the intro ends, in full.
    expect(sources[2]!.start).toHaveBeenCalledWith(18, 0)
    engine.setIntro(null)
    engine.setMusic(music(3, 'war'))
    expect(sources).toHaveLength(3)
  })

  it('music picked meanwhile takes the place of the one waiting', async () => {
    const { engine, sources } = setup()
    engine.setIntro(intro(1))
    engine.setMusic(music(2, 'war'))
    await flush()
    engine.setMusic(music(3, 'doom'))
    await vi.advanceTimersByTimeAsync(200)
    const [, war, doom] = sources
    expect(war!.stop).toHaveBeenCalled()
    expect(doom!.start).toHaveBeenCalledWith(18, 0)
  })
})

describe('ambient sounds', () => {
  it('play together, copies sharing the file and starting apart', async () => {
    const { engine, context, sources, gain } = setup()
    engine.setAmbient([rain('1'), rain('2', { offset: 0.5 })])
    await flush()
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1)
    expect(sources[1]!.start).toHaveBeenCalledWith(0, 30)
    engine.setAmbient([rain('2')])
    expect(gain(0).lastRamp).toEqual(['ramp', 0, 13])
    expect(gain(1).lastRamp).toEqual(['ramp', 1, 13])
  })

  it('with pauses, play once, wait a random time, and play again', async () => {
    const { engine, sources } = setup()
    engine.setAmbient([rain('1', { pauses: { min: 5, max: 9 } })])
    await flush()
    expect(sources[0]!.loop).toBe(false)
    sources[0]!.onended?.()
    await vi.advanceTimersByTimeAsync(4999)
    expect(sources).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(4001)
    expect(sources).toHaveLength(2)
  })

  it('pauses switched off during one bring the sound back at once, looping', async () => {
    const { engine, sources } = setup()
    engine.setAmbient([rain('1', { pauses: { min: 50, max: 90 } })])
    await flush()
    sources[0]!.onended?.()
    engine.setAmbient([rain('1')])
    expect(sources[1]).toMatchObject({ loop: true })
    // Stopped during a pause, it does not come back.
    engine.setAmbient([rain('1', { pauses: { min: 4, max: 4 } })])
    sources[1]!.onended?.()
    engine.setAmbient([])
    await vi.advanceTimersByTimeAsync(10_000)
    expect(sources).toHaveLength(2)
  })
})

describe('helpers', () => {
  it('loop points that make no loop fall back to the whole track', () => {
    const at = (loopStart: number, loopEnd: number | null) =>
      loopRegion({ loop: true, loopStart, loopEnd, pauses: null }, 60)
    expect(at(5, null)).toEqual({ start: 5, end: 60 })
    expect(at(5, 100)).toEqual({ start: 5, end: 60 })
    expect(at(30, 20)).toEqual({ start: 0, end: 60 })
  })

  it('the same seed gives the same chances', () => {
    const [a, b] = [seededRandom(42), seededRandom(42)]
    const values = [a(), a(), a()]
    expect([b(), b(), b()]).toEqual(values)
    expect(new Set(values).size).toBe(3)
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...values)).toBeLessThan(1)
  })
})

describe('video sound and blackout', () => {
  it('routes a video through the music channel, fading in and out', () => {
    const { engine, gain } = setup()
    const video = {
      play: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    } as unknown as HTMLMediaElement
    const sound = engine.attachElement(video, 2)
    expect(video.play).toHaveBeenCalled()
    expect(gain(0).lastRamp).toEqual(['ramp', 1, 12])
    sound.release(1)
    sound.release(5) // once is enough
    expect(gain(0).lastRamp).toEqual(['ramp', 0, 11])
  })

  it('silences the background for the blackout, and brings it back', () => {
    const { engine, silence } = setup()
    engine.setSilenced(true, 0.8)
    expect(silence.lastRamp).toEqual(['ramp', 0, 10.8])
    engine.setSilenced(false, 0.8)
    expect(silence.lastRamp).toEqual(['ramp', 1, 10.8])
  })
})
