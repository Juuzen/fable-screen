import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createLibrary, type Library } from '@/app/library/library'
import { createShowStore, SHOW_STORAGE_KEY, type ShowStore } from '@/app/store/showStore'
import {
  createEmptyShow,
  resolveTrack,
  singleTrack,
  DEFAULT_FRAMING,
  createEncounter,
  createNarrativeScene,
  createTextOverlay,
  DEFAULT_SHOW_DEFAULTS,
  type NarrativeScene,
  type ShowState,
} from '@/domain'
import { LibraryDb } from '@/infra/library/libraryDb'

import { saveLiveAudio } from './saveLiveAudio'
import { goLive, refreshLive, useLiveSceneRefresh } from './liveScene'

let lib: Library
let store: ShowStore
let dbCount = 0

beforeEach(() => {
  lib = createLibrary(new LibraryDb(`test-live-${++dbCount}`))
  store = createShowStore({ storage: null })
})

afterEach(async () => {
  await lib.db.delete()
})

async function addMolo(): Promise<NarrativeScene> {
  const blob = new Blob(['x'], { type: 'audio/ogg' })
  const tema = await lib.addAsset({ name: 'tema', blob, role: 'music' })
  const area = await lib.createArea('Porto')
  const scene = (await lib.addScene(
    createNarrativeScene('molo', 'Il molo'),
    area.id,
  )) as NarrativeScene
  return lib.saveScene({
    ...scene,
    media: { assetId: 'molo.png', videoAudio: false, framing: DEFAULT_FRAMING },
    texts: [{ ...createTextOverlay('title', 'Porto di Nerea'), autoShow: true }],
    audio: singleTrack(tema.id, { fadeSeconds: 0 }),
  })
}

describe('goLive', () => {
  it('sends a narrative scene on air with its timings resolved', async () => {
    await addMolo()
    await lib.saveShowDefaults({ ...DEFAULT_SHOW_DEFAULTS, fadeSeconds: 3 })
    expect(await goLive('molo', { library: lib, store })).toBe(true)
    const { show } = store.getState()
    expect(show.audio.music).toMatchObject({ byDefault: true, fadeSeconds: 0 })
    expect(show).toMatchObject({ mode: 'scene', cue: 1, textVisibility: { title: true } })
    expect(show.live).toMatchObject({
      sceneId: 'molo',
      media: { assetId: 'molo.png' },
      audio: { music: [{ volume: 100, loop: true, fadeSeconds: 0 }] },
      fadeSeconds: 3,
    })
  })

  it('refuses battle scenes and missing ones', async () => {
    const area = await lib.createArea('Porto')
    await lib.addScene(createEncounter('agguato', 'Agguato'), area.id)
    expect(await goLive('agguato', { library: lib, store })).toBe(false)
    expect(await goLive('nope', { library: lib, store })).toBe(false)
    expect(store.getState().show.cue).toBe(0)
  })
})

describe('keeping the live scene up to date', () => {
  it('follows edits of the live scene and of the defaults, without a new cue', async () => {
    const molo = await addMolo()
    await goLive('molo', { library: lib, store })

    await lib.saveScene({ ...molo, name: 'Il molo, di notte' })
    await lib.saveShowDefaults({ ...DEFAULT_SHOW_DEFAULTS, fadeSeconds: 9 })
    await refreshLive({ library: lib, store })
    expect(store.getState().show).toMatchObject({
      cue: 1,
      live: { name: 'Il molo, di notte', fadeSeconds: 9 },
    })
  })

  it('changes nothing when nothing the players see changed, or the scene is gone', async () => {
    await addMolo()
    await goLive('molo', { library: lib, store })
    const changes = vi.fn<(show: ShowState) => void>()
    store.changes.subscribe(changes)

    await refreshLive({ library: lib, store })
    await lib.deleteScene('molo')
    await refreshLive({ library: lib, store })
    expect(changes).not.toHaveBeenCalled()
    expect(store.getState().show.live?.name).toBe('Il molo')
  })

  it('happens on its own while the Master is open', async () => {
    const molo = await addMolo()
    await goLive('molo', { library: lib, store })
    const { unmount } = renderHook(() => useLiveSceneRefresh({ library: lib, store }))

    await lib.saveScene({ ...molo, name: 'Il faro' })
    await waitFor(() => expect(store.getState().show.live?.name).toBe('Il faro'))
    unmount()
  })
})

describe('saveLiveAudio', () => {
  it('writes the sound of the moment into the scene, and it keeps playing as it is', async () => {
    await addMolo()
    const blob = new Blob(['x'], { type: 'audio/ogg' })
    const rain = await lib.addAsset({ name: 'Pioggia', blob, role: 'music' })
    await goLive('molo', { library: lib, store })
    const { dispatch } = store.getState()
    dispatch({ type: 'SET_MUSIC', changes: { volume: 40 } })
    const track = { ...resolveTrack(rain.id, rain, 2), pauses: { min: 5, max: 9 } }
    dispatch({ type: 'ADD_AMBIENT', id: 'rain-1', track })
    dispatch({ type: 'SET_AMBIENT', id: 'rain-1', changes: { volume: 60 } })

    await saveLiveAudio({ library: lib, store })
    const saved = (await lib.getScene('molo')) as NarrativeScene
    // Only what differs from the library is written.
    expect(saved.audio).toMatchObject({
      music: [{ id: 'music', settings: { volume: 40, fadeSeconds: 0 } }],
      defaultMusicId: 'music',
      ambient: [
        { id: 'rain-1', assetId: rain.id, settings: { volume: 60 }, pauses: { min: 5, max: 9 } },
      ],
    })

    const before = store.getState().show.audio
    await refreshLive({ library: lib, store })
    const after = store.getState().show.audio
    expect(after.music?.run).toBe(before.music?.run)
    expect(after.ambient).toMatchObject([{ id: 'rain-1', linkId: 'rain-1', volume: 60 }])
  })
})

describe('show store', () => {
  function memoryStorage() {
    const data = new Map<string, string>()
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      data,
    }
  }

  it('remembers what is on air across a reload of the Master', async () => {
    await addMolo()
    const storage = memoryStorage()
    const first = createShowStore({ storage })
    await goLive('molo', { library: lib, store: first })
    first.getState().dispatch({ type: 'SET_BLACKOUT', on: true })

    const reloaded = createShowStore({ storage })
    expect(reloaded.getState().show).toEqual(first.getState().show)
  })

  it('reads a show of phase 21: the track of the scene on air goes on', () => {
    const storage = memoryStorage()
    const { audio: _audio, ...show } = createEmptyShow()
    const live = {
      sceneId: 'molo',
      name: 'Il molo',
      media: null,
      texts: [],
      audio: { assetId: 'tema', fadeSeconds: 4 },
      fadeSeconds: 1,
    }
    const state = { show: { ...show, live } }
    storage.setItem(SHOW_STORAGE_KEY, JSON.stringify({ state, version: 2 }))
    expect(createShowStore({ storage }).getState().show).toMatchObject({
      live: { audio: { defaultMusicId: 'music' } },
      audio: { music: { assetId: 'tema', fadeSeconds: 4 } },
    })
  })

  it('starts empty when the stored value is corrupt', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const storage = memoryStorage()
    storage.setItem(
      SHOW_STORAGE_KEY,
      JSON.stringify({ state: { show: { mode: 'party' } }, version: 1 }),
    )
    expect(createShowStore({ storage }).getState().show.live).toBeNull()
  })

  it('publishes changes, not commands that change nothing', () => {
    const changes = vi.fn<(show: ShowState) => void>()
    store.changes.subscribe(changes)
    store.getState().dispatch({ type: 'EXIT_BATTLE' })
    store.getState().dispatch({ type: 'ENTER_BATTLE' })
    expect(changes).toHaveBeenCalledOnce()
    expect(changes).toHaveBeenCalledWith(expect.objectContaining({ mode: 'battle' }))
  })
})
