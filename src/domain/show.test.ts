import { describe, expect, it } from 'vitest'

import { classifyFile, DEFAULT_TRACK_INFO, fitsRole } from './asset'
import { singleTrack } from './audio'
import {
  DEFAULT_HEADING_LOOK,
  EMPTY_HEADING,
  HEADING_ID,
  headingPosition,
  type Heading,
} from './heading'
import { createEncounter, createNarrativeScene, SceneSchema, type NarrativeScene } from './scene'
import {
  applyShowCommand,
  createEmptyShow,
  resolveLiveScene,
  type LiveScene,
  type QuickText,
  type ShowState,
} from './show'
import { DEFAULT_SHOW_DEFAULTS } from './showDefaults'
import { createTextOverlay, DEFAULT_TEXT_STYLE, fontAssetId, fontAssetRef } from './text'

const placed = { areaId: 'porto', order: 0, updatedAt: 0 }

function narrative(patch: Partial<NarrativeScene> = {}): NarrativeScene {
  return { ...(createNarrativeScene('molo', 'Il molo') as NarrativeScene), ...placed, ...patch }
}

const title = { ...createTextOverlay('title', 'Porto di Nerea'), autoShow: true }
const date = { ...createTextOverlay('date', 'Anno 1012'), autoShow: false }

const live = (patch: Partial<NarrativeScene> = {}): LiveScene =>
  resolveLiveScene(narrative({ texts: [title, date], ...patch }), DEFAULT_SHOW_DEFAULTS)

const onAir = (scene = live()): ShowState =>
  applyShowCommand(createEmptyShow(), { type: 'GO_LIVE', scene })

describe('scenes', () => {
  it('are narrative or battle, told apart by kind', () => {
    expect(SceneSchema.parse(narrative()).kind).toBe('narrative')
    expect(SceneSchema.parse({ ...createEncounter('agguato', 'Agguato'), ...placed }).kind).toBe(
      'battle',
    )
    expect(SceneSchema.safeParse({ ...narrative(), kind: 'cutscene' }).success).toBe(false)
  })

  it('keep their rules: a party member joins a battle once, text ids are unique', () => {
    const battle = { ...createEncounter('agguato', 'Agguato'), ...placed }
    expect(SceneSchema.safeParse({ ...battle, partyUnitIds: ['lyra', 'lyra'] }).success).toBe(false)
    expect(SceneSchema.safeParse(narrative({ texts: [title, title] })).success).toBe(false)
  })

  it('refuse texts outside the stage and colours that are not #rrggbb', () => {
    const off = { ...title, position: { x: 5000, y: 10 } }
    const red = { ...title, style: { ...title.style, color: 'red' } }
    expect(SceneSchema.safeParse(narrative({ texts: [off] })).success).toBe(false)
    expect(SceneSchema.safeParse(narrative({ texts: [red] })).success).toBe(false)
  })
})

describe('resolveLiveScene', () => {
  it('fills the timings the scene leaves to the defaults', () => {
    const tracks = new Map([['tema', { durationMs: null, track: DEFAULT_TRACK_INFO }]])
    const scene = narrative({
      audio: singleTrack('tema', { fadeSeconds: 0 }),
      fadeSeconds: null,
    })
    expect(resolveLiveScene(scene, DEFAULT_SHOW_DEFAULTS, tracks)).toMatchObject({
      sceneId: 'molo',
      name: 'Il molo',
      media: null,
      heading: null,
      texts: [],
      // 0 is the scene's own choice (no fade), not a missing value.
      audio: { defaultMusicId: 'music', music: [{ assetId: 'tema', fadeSeconds: 0 }] },
      fadeSeconds: 1,
    })
  })
})

describe('applyShowCommand', () => {
  it('GO_LIVE puts the scene on air with a new cue, showing the texts set to appear', () => {
    const state = onAir()
    expect(state).toMatchObject({
      mode: 'scene',
      cue: 1,
      textVisibility: { title: true, date: false },
    })
    const next = applyShowCommand(state, {
      type: 'GO_LIVE',
      scene: live({ id: 'faro', texts: [] }),
    })
    expect(next.cue).toBe(2)
    expect(next.live?.sceneId).toBe('faro')
    expect(next.textVisibility).toEqual({})
  })

  it('GO_LIVE hides the quick text, keeping its words for later', () => {
    const quickText: QuickText = {
      text: 'Tre giorni dopo…',
      style: DEFAULT_TEXT_STYLE,
      visible: true,
    }
    const state = applyShowCommand(onAir(), { type: 'SET_QUICK_TEXT', quickText })
    expect(applyShowCommand(state, { type: 'GO_LIVE', scene: live() }).quickText).toEqual({
      ...quickText,
      visible: false,
    })
  })

  it('REFRESH_LIVE follows edits of the live scene without a new cue', () => {
    let state = applyShowCommand(onAir(), {
      type: 'SET_TEXT_VISIBLE',
      textId: 'title',
      visible: false,
    })
    const extra = { ...createTextOverlay('extra', 'Nuovo'), autoShow: true }
    state = applyShowCommand(state, {
      type: 'REFRESH_LIVE',
      scene: live({ name: 'Il molo, di notte', texts: [title, extra] }),
    })
    expect(state.cue).toBe(1)
    expect(state.live?.name).toBe('Il molo, di notte')
    // What the GM hid stays hidden, the removed text is forgotten, the new one waits.
    expect(state.textVisibility).toEqual({ title: false, extra: false })
  })

  it('REFRESH_LIVE of another scene changes nothing', () => {
    const state = onAir()
    expect(applyShowCommand(state, { type: 'REFRESH_LIVE', scene: live({ id: 'faro' }) })).toBe(
      state,
    )
  })

  it('SET_TEXT_VISIBLE toggles texts of the live scene only', () => {
    const state = onAir()
    const shown = applyShowCommand(state, {
      type: 'SET_TEXT_VISIBLE',
      textId: 'date',
      visible: true,
    })
    expect(shown.textVisibility.date).toBe(true)
    expect(
      applyShowCommand(shown, { type: 'SET_TEXT_VISIBLE', textId: 'date', visible: true }),
    ).toBe(shown)
    expect(
      applyShowCommand(state, { type: 'SET_TEXT_VISIBLE', textId: 'nope', visible: true }),
    ).toBe(state)
  })

  it('SET_BLACKOUT covers the screen, remembering whether the music goes too', () => {
    const dark = applyShowCommand(onAir(), { type: 'SET_BLACKOUT', on: true, withAudio: true })
    expect(dark.blackout).toEqual({ on: true, withAudio: true })
    const light = applyShowCommand(dark, { type: 'SET_BLACKOUT', on: false })
    expect(light.blackout).toEqual({ on: false, withAudio: true })
    expect(applyShowCommand(light, { type: 'SET_BLACKOUT', on: false })).toBe(light)
  })

  it('a battle takes the screen and gives it back to the scene before it', () => {
    let state = applyShowCommand(onAir(), {
      type: 'SET_TEXT_VISIBLE',
      textId: 'date',
      visible: true,
    })
    state = applyShowCommand(state, { type: 'ENTER_BATTLE' })
    expect(state).toMatchObject({ mode: 'battle', cue: 2 })
    expect(state.live?.sceneId).toBe('molo')
    expect(applyShowCommand(state, { type: 'ENTER_BATTLE' })).toBe(state)

    state = applyShowCommand(state, { type: 'EXIT_BATTLE' })
    expect(state).toMatchObject({ mode: 'scene', cue: 3 })
    // Coming back is entering the scene again.
    expect(state.textVisibility).toEqual({ title: true, date: false })
    expect(applyShowCommand(state, { type: 'EXIT_BATTLE' })).toBe(state)
  })

  it('GO_LIVE during a battle leaves the battle', () => {
    const state = applyShowCommand(onAir(), { type: 'ENTER_BATTLE' })
    expect(applyShowCommand(state, { type: 'GO_LIVE', scene: live() }).mode).toBe('scene')
  })
})

describe('fonts', () => {
  it('refer to a library file or to a built-in font', () => {
    expect(fontAssetId(fontAssetRef('abc'))).toBe('abc')
    expect(fontAssetId('builtin:cinzel')).toBeNull()
  })

  it('are recognised by their extension, whatever type the browser reports', () => {
    expect(classifyFile('', 'Uncial.TTF')).toEqual({ kind: 'font', mime: 'font/ttf' })
    expect(classifyFile('application/x-font-otf', 'runes.otf')).toEqual({
      kind: 'font',
      mime: 'font/otf',
    })
    expect(classifyFile('font/woff2', 'no-extension')).toEqual({ kind: 'font', mime: 'font/woff2' })
    expect(classifyFile('image/png', 'map.png')).toEqual({ kind: 'image', mime: 'image/png' })
    expect(classifyFile('application/pdf', 'rules.pdf')).toBeNull()
  })

  it('go on their own shelf only', () => {
    expect(fitsRole('font', 'font')).toBe(true)
    expect(fitsRole('font', 'art')).toBe(false)
    expect(fitsRole('image', 'font')).toBe(false)
  })
})

describe('how long a change of picture lasts', () => {
  it('is the fade of what comes in, both ways', () => {
    const scene = { ...onAir().live!, fadeSeconds: 4 }
    const shown = applyShowCommand(createEmptyShow(), { type: 'GO_LIVE', scene })
    expect(shown.fadeSeconds).toBe(4)
    const fighting = applyShowCommand(shown, { type: 'ENTER_BATTLE', fadeSeconds: 0.5 })
    expect(fighting.fadeSeconds).toBe(0.5)
    expect(applyShowCommand(fighting, { type: 'EXIT_BATTLE' }).fadeSeconds).toBe(4)
  })

  it('is the fade of the battle itself when nothing follows it', () => {
    const fighting = applyShowCommand(createEmptyShow(), { type: 'ENTER_BATTLE', fadeSeconds: 3 })
    expect(applyShowCommand(fighting, { type: 'EXIT_BATTLE' })).toMatchObject({
      live: null,
      fadeSeconds: 3,
    })
  })
})

describe('the title block', () => {
  const heading = { ...EMPTY_HEADING, title: 'Porto di Nerea' }
  const withHeading = (patch: Partial<Heading> = {}) =>
    resolveLiveScene(
      {
        ...(createNarrativeScene('porto', 'Porto') as NarrativeScene),
        areaId: null,
        order: 0,
        updatedAt: 0,
        heading: { ...heading, ...patch },
      },
      DEFAULT_SHOW_DEFAULTS,
    )
  const enter = (patch?: Partial<Heading>) =>
    applyShowCommand(createEmptyShow(), { type: 'GO_LIVE', scene: withHeading(patch) })

  it('is null with nothing to read, else takes from the defaults what it does not set', () => {
    expect(withHeading({ title: '  ' }).heading).toBeNull()
    expect(withHeading({ title: '', subtitle: 'Alba' }).heading).not.toBeNull()
    expect(withHeading({ color: '#ff0000' }).heading).toMatchObject({
      color: '#ff0000',
      sizePx: DEFAULT_HEADING_LOOK.sizePx,
      place: DEFAULT_HEADING_LOOK.place,
    })
  })

  it('comes in with the scene, unless the GM shows it by hand', () => {
    expect(enter({ stay: 'timed' }).textVisibility).toEqual({ [HEADING_ID]: true })
    expect(enter({ stay: 'fixed' }).textVisibility).toEqual({ [HEADING_ID]: true })
    const manual = enter({ stay: 'manual', delaySeconds: 5 })
    expect(manual.live?.heading?.delaySeconds).toBe(0)
    expect(manual.textVisibility).toEqual({ [HEADING_ID]: false })
    const command = { type: 'SET_TEXT_VISIBLE', textId: HEADING_ID, visible: true } as const
    expect(applyShowCommand(manual, command).textVisibility).toEqual({ [HEADING_ID]: true })
    // Without a title block the command does nothing.
    const none = enter({ title: '' })
    expect(applyShowCommand(none, command)).toBe(none)
  })

  it('written while the scene is on air, it shows; hidden, it stays hidden', () => {
    const none = enter({ title: '' })
    const written = applyShowCommand(none, { type: 'REFRESH_LIVE', scene: withHeading() })
    expect(written.textVisibility).toEqual({ [HEADING_ID]: true })
    const hidden = applyShowCommand(written, {
      type: 'SET_TEXT_VISIBLE',
      textId: HEADING_ID,
      visible: false,
    })
    const edited = withHeading({ title: 'Porto' })
    expect(
      applyShowCommand(hidden, { type: 'REFRESH_LIVE', scene: edited }).textVisibility,
    ).toEqual({ [HEADING_ID]: false })
  })

  it('sits on one of nine spots, or where it was dragged', () => {
    expect(headingPosition({ anchor: 'top-right', position: null })).toEqual({ x: 1824, y: 96 })
    expect(headingPosition({ anchor: 'center', position: null })).toEqual({ x: 960, y: 540 })
    expect(headingPosition({ anchor: 'top', position: { x: 5, y: 6 } })).toEqual({ x: 5, y: 6 })
  })
})
