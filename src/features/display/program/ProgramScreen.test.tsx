import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  applyShowCommand,
  createEmptyBattle,
  createEmptyShow,
  AMBIENT_EFFECTS,
  TRANSITIONS,
  DEFAULT_FRAMING,
  EMPTY_HEADING,
  createNarrativeScene,
  createTextOverlay,
  DEFAULT_SHOW_DEFAULTS,
  DEFAULT_TEXT_STYLE,
  resolveLiveScene,
  type LiveScene,
  type NarrativeScene,
  type ShowCommand,
  type ShowState,
} from '@/domain'
import { AssetResolverProvider } from '@/app/assets/AssetResolverProvider'
import type { ResolvedAsset } from '@/app/assets/assetResolver'

import { ambienceLoader, TRANSITION_COVERED_AT, transitionLoader } from '@/effects'

import { demoBattle } from '../demo/demoBattle'
import { changeDelayOf, fadeSecondsOf, programOf, REDUCED_MOTION_MAX_SECONDS } from './program'
import { ProgramScreen, READY_TIMEOUT_MS } from './ProgramScreen'

function scene(id: string, patch: Partial<NarrativeScene> = {}): LiveScene {
  const base = createNarrativeScene(id, id) as NarrativeScene
  return resolveLiveScene(
    { ...base, areaId: 'a', order: 0, updatedAt: 0, ...patch },
    DEFAULT_SHOW_DEFAULTS,
  )
}

const pictured = (id: string) =>
  scene(id, { media: { assetId: `${id}.png`, videoAudio: false, framing: DEFAULT_FRAMING } })

const play = (...commands: ShowCommand[]): ShowState =>
  commands.reduce((show, command) => applyShowCommand(show, command), createEmptyShow())

const files = (id: string): ResolvedAsset | null =>
  id === 'gone.png' ? null : { url: `blob:${id}`, kind: id.endsWith('.mp4') ? 'video' : 'image' }

function renderProgram(show: ShowState | null, battle = createEmptyBattle()) {
  const ui = (s: ShowState | null, b = battle) => (
    <AssetResolverProvider resolver={files}>
      <ProgramScreen battle={b} show={s} />
    </AssetResolverProvider>
  )
  const result = render(ui(show))
  return { ...result, update: (s: ShowState | null, b = battle) => result.rerender(ui(s, b)) }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('programOf', () => {
  it('is black until something goes on air, then the scene or the battle', () => {
    expect(programOf(null).kind).toBe('black')
    expect(programOf(createEmptyShow()).kind).toBe('black')
    expect(programOf(play({ type: 'GO_LIVE', scene: scene('molo') }))).toMatchObject({
      kind: 'scene',
      key: 'scene:1',
    })
    expect(
      programOf(play({ type: 'GO_LIVE', scene: scene('molo') }, { type: 'ENTER_BATTLE' })),
    ).toEqual({ kind: 'battle', key: 'battle:2' })
  })

  it('gives every cue its own key, so the same scene sent again crossfades too', () => {
    const once = play({ type: 'GO_LIVE', scene: scene('molo') })
    const twice = applyShowCommand(once, { type: 'GO_LIVE', scene: scene('molo') })
    expect(programOf(once).key).not.toBe(programOf(twice).key)
  })
})

describe('fadeSecondsOf', () => {
  it('is the fade of what came in, kept short with reduced motion', () => {
    const show = play({ type: 'GO_LIVE', scene: scene('molo', { fadeSeconds: 4 }) })
    expect(fadeSecondsOf(show, false)).toBe(4)
    expect(fadeSecondsOf(show, true)).toBe(0.2)
    expect(fadeSecondsOf(null, false)).toBe(0)
  })
})

describe('ProgramScreen', () => {
  it('is black while nothing is on air, whatever the battle holds', () => {
    renderProgram(createEmptyShow(), demoBattle)
    expect(screen.getByTestId('program-black')).toBeEmptyDOMElement()
    expect(screen.queryByTestId('program-battle')).not.toBeInTheDocument()
  })

  it('shows the picture of the scene on air once it has loaded', () => {
    const { container } = renderProgram(play({ type: 'GO_LIVE', scene: pictured('molo') }))
    const layer = screen.getByTestId('program-scene')
    expect(layer).toHaveAttribute('data-ready', 'false')
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', 'blob:molo.png')
    fireEvent.load(img!)
    expect(layer).toHaveAttribute('data-ready', 'true')
    expect(screen.queryByTestId('program-battle')).not.toBeInTheDocument()
  })

  it('plays a video scene silently and in a loop', () => {
    renderProgram(
      play({
        type: 'GO_LIVE',
        scene: scene('mare', {
          media: { assetId: 'mare.mp4', videoAudio: false, framing: DEFAULT_FRAMING },
        }),
      }),
    )
    const video = screen.getByTestId('background-video') as HTMLVideoElement
    expect(video.loop).toBe(true)
    expect(video.muted).toBe(true)
  })

  it('does not wait for a scene with no picture, or whose file is gone', () => {
    renderProgram(play({ type: 'GO_LIVE', scene: scene('buio') }))
    expect(screen.getByTestId('program-scene')).toHaveAttribute('data-ready', 'true')
    expect(screen.getByTestId('narrative-scene').querySelector('img')).toBeNull()
  })

  it('does not wait for ever for a picture slow to load', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    renderProgram(play({ type: 'GO_LIVE', scene: pictured('lento') }))
    expect(screen.getByTestId('program-scene')).toHaveAttribute('data-ready', 'false')
    act(() => vi.advanceTimersByTime(READY_TIMEOUT_MS))
    expect(screen.getByTestId('program-scene')).toHaveAttribute('data-ready', 'true')
  })

  it('crossfades: the next scene comes in over the one on air, which stays until it is covered', () => {
    const first = play({ type: 'GO_LIVE', scene: pictured('molo') })
    const { update } = renderProgram(first)
    update(applyShowCommand(first, { type: 'GO_LIVE', scene: pictured('faro') }))

    const layers = screen.getAllByTestId('program-scene')
    expect(layers).toHaveLength(2)
    const [outgoing, incoming] = layers.map((el) =>
      el.querySelector('[data-testid="narrative-scene"]')?.getAttribute('data-scene-id'),
    )
    expect([outgoing, incoming]).toEqual(['molo', 'faro'])
    // The newer cue is stacked above.
    expect(Number(layers[1]!.style.zIndex)).toBeGreaterThan(Number(layers[0]!.style.zIndex))
  })

  it('the outgoing picture leaves once the crossfade is over', async () => {
    const first = play({ type: 'GO_LIVE', scene: scene('molo', { fadeSeconds: 0 }) })
    const { update } = renderProgram(first)
    update(applyShowCommand(first, { type: 'GO_LIVE', scene: scene('faro', { fadeSeconds: 0 }) }))
    await waitFor(() => expect(screen.getAllByTestId('program-scene')).toHaveLength(1), {
      timeout: READY_TIMEOUT_MS + 1000,
    })
    expect(screen.getByTestId('narrative-scene')).toHaveAttribute('data-scene-id', 'faro')
  })

  it('a battle takes the screen from the scene, then gives it back', () => {
    const onAir = play({ type: 'GO_LIVE', scene: scene('molo') })
    const { update } = renderProgram(onAir, demoBattle)
    const fighting = applyShowCommand(onAir, { type: 'ENTER_BATTLE' })
    update(fighting, demoBattle)
    expect(screen.getByTestId('program-battle')).toBeInTheDocument()
    expect(screen.getAllByTestId(/^nameplate-/).length).toBeGreaterThan(0)

    update(applyShowCommand(fighting, { type: 'EXIT_BATTLE' }), demoBattle)
    const scenes = screen.getAllByTestId('program-scene')
    expect(scenes.at(-1)!.querySelector('[data-scene-id="molo"]')).not.toBeNull()
  })

  it('covers everything with the blackout, and lifts it', async () => {
    const onAir = play({ type: 'GO_LIVE', scene: scene('molo') })
    const { update } = renderProgram(onAir)
    expect(screen.queryByTestId('blackout')).not.toBeInTheDocument()

    const dark = applyShowCommand(onAir, { type: 'SET_BLACKOUT', on: true })
    update(dark)
    expect(screen.getByTestId('blackout')).toBeInTheDocument()

    update(applyShowCommand(dark, { type: 'SET_BLACKOUT', on: false }))
    await waitFor(() => expect(screen.queryByTestId('blackout')).not.toBeInTheDocument())
  })
})

describe('texts over the picture', () => {
  const title = createTextOverlay('title', 'Porto di Nerea')
  const date = { ...createTextOverlay('date', 'Anno 1012'), autoShow: false }
  const harbour = scene('molo', { texts: [title, date] })

  it('shows the texts that appear with the scene, and those the GM turns on', async () => {
    const onAir = play({ type: 'GO_LIVE', scene: harbour })
    const { update } = renderProgram(onAir)
    expect(screen.getByText('Porto di Nerea')).toBeInTheDocument()
    expect(screen.queryByText('Anno 1012')).not.toBeInTheDocument()

    const both = applyShowCommand(onAir, {
      type: 'SET_TEXT_VISIBLE',
      textId: 'date',
      visible: true,
    })
    update(both)
    expect(screen.getByText('Anno 1012')).toBeInTheDocument()

    update(applyShowCommand(both, { type: 'SET_TEXT_VISIBLE', textId: 'title', visible: false }))
    await waitFor(() => expect(screen.queryByText('Porto di Nerea')).not.toBeInTheDocument())
  })

  it('places a text by its anchor, in its font and size', () => {
    renderProgram(play({ type: 'GO_LIVE', scene: harbour }))
    const text = screen.getByText('Porto di Nerea')
    expect(text.style.left).toBe('960px')
    expect(text.style.top).toBe(`${title.position.y}px`)
    expect(text.style.transform).toBe('translate(-50%, -50%)')
    expect(text.style.fontSize).toBe('72px')
    expect(text.style.fontFamily).toContain('Cinzel')
  })

  it('keeps the scene texts off the battle, but the quick text over anything', async () => {
    const quick = { text: 'Tre giorni dopo', style: DEFAULT_TEXT_STYLE, visible: true }
    const battle = play(
      { type: 'GO_LIVE', scene: harbour },
      { type: 'ENTER_BATTLE' },
      { type: 'SET_QUICK_TEXT', quickText: quick },
    )
    const { update } = renderProgram(battle)
    expect(screen.queryByText('Porto di Nerea')).not.toBeInTheDocument()
    expect(screen.getByText('Tre giorni dopo')).toBeInTheDocument()

    update(
      applyShowCommand(battle, { type: 'SET_QUICK_TEXT', quickText: { ...quick, visible: false } }),
    )
    await waitFor(() => expect(screen.queryByText('Tre giorni dopo')).not.toBeInTheDocument())
  })

  it('goes under the blackout', () => {
    renderProgram(play({ type: 'GO_LIVE', scene: harbour }, { type: 'SET_BLACKOUT', on: true }))
    const layer = screen.getByTestId('text-overlays')
    expect(layer.compareDocumentPosition(screen.getByTestId('blackout'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })
})

describe('a scene with a title and a framing', () => {
  it('shows title and subtitle as one block, and lets it go with the scene', async () => {
    const heading = { ...EMPTY_HEADING, title: 'Porto di Nerea', subtitle: 'Alba' }
    const enter = { type: 'GO_LIVE', scene: scene('porto', { heading }) } as const
    const { update } = renderProgram(play(enter))
    expect(screen.getByTestId('heading')).toHaveTextContent('Porto di NereaAlba')
    const cut = { ...scene('faro'), fadeSeconds: 0 }
    update(play(enter, { type: 'GO_LIVE', scene: cut }))
    await waitFor(() => expect(screen.queryByTestId('heading')).not.toBeInTheDocument())
  })

  it('places the picture as framed, and lets what covered the screen show', () => {
    const framing = { ...DEFAULT_FRAMING, x: 40, scale: 0.5, rotation: 90, flipX: true }
    const media = { assetId: 'a.png', videoAudio: false, framing }
    const { container } = renderProgram(play({ type: 'GO_LIVE', scene: scene('a', { media }) }))
    expect(container.querySelector('img')).toHaveStyle({
      overflow: 'visible',
      transform: 'translate(40px, 0px) rotate(90deg) scale(-0.5, 0.5)',
    })
  })
})

describe('ambient effects and transitions', () => {
  const rain = { effect: 'fx:rain', opacity: 100 } as const
  const fog = { effect: 'asset:fog.mp4', opacity: 40 } as const

  it('an effect of both scenes is never taken down', () => {
    const first = { type: 'GO_LIVE', scene: scene('molo', { effects: [rain, fog] }) } as const
    const { update } = renderProgram(play(first))
    const drops = screen.getByTestId('effect-fx:rain')
    expect(
      within(screen.getByTestId('effect-asset:fog.mp4')).getByTestId('background-video'),
    ).toBeTruthy()
    update(play(first, { type: 'GO_LIVE', scene: scene('faro', { effects: [rain] }) }))
    expect(screen.getByTestId('effect-fx:rain')).toBe(drops)
  })

  it('a transition hides the change instead of a crossfade, unless motion is reduced', () => {
    const show = play({ type: 'ENTER_BATTLE', fadeSeconds: 4, transition: 'iris' })
    expect(fadeSecondsOf(show, false)).toBe(0)
    expect(changeDelayOf(show, false)).toBe(TRANSITION_COVERED_AT.iris)
    expect(changeDelayOf(show, true)).toBe(0)
    expect(fadeSecondsOf(show, true)).toBe(REDUCED_MOTION_MAX_SECONDS)
  })

  it('every effect and transition offered to the GM exists', () => {
    const drawn = AMBIENT_EFFECTS.filter((name) => name !== 'vignette')
    expect(drawn.filter((name) => !ambienceLoader(name))).toEqual([])
    expect(TRANSITIONS.filter((name) => !transitionLoader(name))).toEqual([])
    expect(TRANSITIONS.filter((name) => !TRANSITION_COVERED_AT[name])).toEqual([])
  })
})
