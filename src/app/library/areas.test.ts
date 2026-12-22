import { Dexie } from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  singleTrack,
  NO_AUDIO,
  DEFAULT_FRAMING,
  createEncounter,
  createNarrativeScene,
  createTextOverlay,
  DEFAULT_FONT_ID,
  DEFAULT_SHOW_DEFAULTS,
  fontAssetRef,
  type NarrativeScene,
  type Scene,
} from '@/domain'
import { LEGACY_SCENES_AREA_NAME, LibraryDb } from '@/infra/library/libraryDb'

import { createLibrary, type Library } from './library'

let lib: Library
let dbCount = 0

beforeEach(() => {
  lib = createLibrary(new LibraryDb(`test-areas-${++dbCount}`), () => 1000)
})

afterEach(async () => {
  await lib.db.delete()
})

const names = (rows: { name: string }[]) => rows.map((r) => r.name)
const addNarrative = (name: string, areaId: string) =>
  lib.addScene(createNarrativeScene(crypto.randomUUID(), name), areaId)

describe('areas', () => {
  it('are listed in the order the GM gives them', async () => {
    const porto = await lib.createArea('Porto')
    const foresta = await lib.createArea('Foresta')
    const rovine = await lib.createArea('Rovine')
    expect([porto.order, foresta.order, rovine.order]).toEqual([0, 1, 2])

    await lib.reorderAreas([rovine.id, porto.id])
    expect(names(await lib.listAreas())).toEqual(['Rovine', 'Porto', 'Foresta'])
    expect((await lib.listAreas()).map((a) => a.order)).toEqual([0, 1, 2])
  })

  it('are renamed and given a cover, and refuse an empty name', async () => {
    const area = await lib.createArea('Porto')
    await lib.saveArea({ ...area, name: 'Porto di Nerea', coverAssetId: 'map' })
    expect(await lib.getArea(area.id)).toMatchObject({
      name: 'Porto di Nerea',
      coverAssetId: 'map',
      updatedAt: 1000,
    })
    await expect(lib.saveArea({ ...area, name: '  ' })).rejects.toBeInstanceOf(Error)
    await expect(lib.createArea('')).rejects.toBeInstanceOf(Error)
  })

  it.each([
    ['delete', ['Agguato']],
    ['keep', ['Agguato', 'Molo']],
  ] as const)('deleted with "%s": encounters always stay, in no area', async (scenes, left) => {
    const porto = await lib.createArea('Porto')
    await addNarrative('Molo', porto.id)
    await lib.addScene(createEncounter('agguato', 'Agguato'), porto.id)
    await lib.deleteArea(porto.id, scenes)
    expect(await lib.listAreas()).toEqual([])
    const kept = await lib.listScenes(null)
    expect(names(kept).sort()).toEqual(left)
    expect(kept.every((s) => s.areaId === null)).toBe(true)
  })

  it('ensureArea gives the first area, creating one only when there is none', async () => {
    const created = await lib.ensureArea('Battaglie')
    expect(created.name).toBe('Battaglie')
    expect((await lib.ensureArea('Altro')).id).toBe(created.id)
    expect(await lib.listAreas()).toHaveLength(1)
  })
})

describe('scenes in areas', () => {
  it('are added at the end of their area and listed in order, area by area', async () => {
    const porto = await lib.createArea('Porto')
    const foresta = await lib.createArea('Foresta')
    await addNarrative('Radura', foresta.id)
    await addNarrative('Molo', porto.id)
    const faro = await addNarrative('Faro', porto.id)
    expect(faro.order).toBe(1)
    expect(names(await lib.listScenes(porto.id))).toEqual(['Molo', 'Faro'])
    expect(names(await lib.listScenes())).toEqual(['Molo', 'Faro', 'Radura'])
  })

  it('can be reordered inside their area', async () => {
    const porto = await lib.createArea('Porto')
    await addNarrative('Molo', porto.id)
    await addNarrative('Faro', porto.id)
    const taverna = await addNarrative('Taverna', porto.id)
    await lib.moveScene(taverna.id, porto.id, 0)
    expect(names(await lib.listScenes(porto.id))).toEqual(['Taverna', 'Molo', 'Faro'])
    await lib.moveScene(taverna.id, porto.id, 99) // past the end = last
    expect(names(await lib.listScenes(porto.id))).toEqual(['Molo', 'Faro', 'Taverna'])
    expect((await lib.listScenes(porto.id)).map((s) => s.order)).toEqual([0, 1, 2])
  })

  it('can move to another area, both areas keeping dense positions', async () => {
    const porto = await lib.createArea('Porto')
    const foresta = await lib.createArea('Foresta')
    await addNarrative('Molo', porto.id)
    const faro = await addNarrative('Faro', porto.id)
    await addNarrative('Taverna', porto.id)
    await addNarrative('Radura', foresta.id)

    await lib.moveScene(faro.id, foresta.id, 0)
    const inPorto = await lib.listScenes(porto.id)
    const inForesta = await lib.listScenes(foresta.id)
    expect(names(inPorto)).toEqual(['Molo', 'Taverna'])
    expect(inPorto.map((s) => s.order)).toEqual([0, 1])
    expect(names(inForesta)).toEqual(['Faro', 'Radura'])
    expect(inForesta.map((s) => s.order)).toEqual([0, 1])
    expect((await lib.getScene(faro.id))?.areaId).toBe(foresta.id)
  })

  it('can leave every area, and come back', async () => {
    const porto = await lib.createArea('Porto')
    const molo = await addNarrative('Molo', porto.id)
    const faro = await addNarrative('Faro', porto.id)
    await lib.moveScene(molo.id, null, 0)
    expect(names(await lib.listScenes(null))).toEqual(['Molo'])
    expect((await lib.listScenes(porto.id)).map((s) => [s.id, s.order])).toEqual([[faro.id, 0]])
    expect(await lib.sceneCounts()).toEqual({ [porto.id]: 1 })
    await lib.moveScene(molo.id, porto.id, 0)
    expect(names(await lib.listScenes(porto.id))).toEqual(['Molo', 'Faro'])
  })

  it('duplicate right after the original, everything but the id', async () => {
    const porto = await lib.createArea('Porto')
    const molo = await addNarrative('Molo', porto.id)
    await addNarrative('Faro', porto.id)
    const copy = await lib.duplicateScene(molo.id, 'Molo (copia)')
    expect(copy?.id).not.toBe(molo.id)
    expect(names(await lib.listScenes(porto.id))).toEqual(['Molo', 'Molo (copia)', 'Faro'])
  })

  it('encounters are still listed apart, by name, for loading on the field', async () => {
    const area = await lib.createArea('Porto')
    await lib.addScene(createEncounter('b', 'Zuffa'), area.id)
    await lib.addScene(createEncounter('a', 'Agguato'), area.id)
    await addNarrative('Molo', area.id)
    expect(names(await lib.listEncounters())).toEqual(['Agguato', 'Zuffa'])
  })

  it('skips corrupt rows', async () => {
    const area = await lib.createArea('Porto')
    await addNarrative('Molo', area.id)
    await lib.db.scenes.put({ id: 'broken', kind: 'narrative', name: 'x' } as unknown as Scene)
    expect(names(await lib.listScenes())).toEqual(['Molo'])
  })
})

describe('files used by areas and scenes', () => {
  const png = () => new Blob([new Uint8Array([1])], { type: 'image/png' })
  const ogg = () => new Blob([new Uint8Array([2])], { type: 'audio/ogg' })
  const ttf = () => new Blob([new Uint8Array([3])], { type: '' })

  it('fonts are stored with a proper type even when the browser gives none', async () => {
    const font = await lib.addAsset({
      name: 'Uncial',
      fileName: 'Uncial.ttf',
      blob: ttf(),
      role: 'font',
    })
    expect(font).toMatchObject({ kind: 'font', mime: 'font/ttf' })
    expect((await lib.getAssetBlob(font.id))?.type).toBe('font/ttf')
  })

  it('are counted, and cleared from every area and scene when deleted', async () => {
    const picture = await lib.addAsset({ name: 'Molo', blob: png(), role: 'background' })
    const theme = await lib.addAsset({ name: 'Tema', blob: ogg(), role: 'music' })
    const font = await lib.addAsset({
      name: 'Rune',
      fileName: 'rune.woff2',
      blob: ttf(),
      role: 'font',
    })
    const area = await lib.createArea('Porto', picture.id)
    const text = { ...createTextOverlay('t', 'Porto di Nerea') }
    text.style = { ...text.style, fontId: fontAssetRef(font.id) }
    const scene = (await lib.addScene(
      createNarrativeScene('molo', 'Molo'),
      area.id,
    )) as NarrativeScene
    await lib.saveScene({
      ...scene,
      media: { assetId: picture.id, videoAudio: false, framing: DEFAULT_FRAMING },
      audio: singleTrack(theme.id),
      texts: [text],
    })

    expect(await lib.assetUsage(picture.id)).toBe(2) // cover, scene picture
    expect(await lib.assetUsage(theme.id)).toBe(1)
    expect(await lib.assetUsage(font.id)).toBe(1)

    await Promise.all([picture, theme, font].map((a) => lib.deleteAsset(a.id)))
    expect((await lib.getArea(area.id))?.coverAssetId).toBeNull()
    const cleared = (await lib.getScene('molo')) as NarrativeScene
    expect(cleared.media).toBeNull()
    expect(cleared.audio).toEqual(NO_AUDIO)
    // The text stays, in the default font.
    expect(cleared.texts[0]).toMatchObject({
      text: 'Porto di Nerea',
      style: { fontId: DEFAULT_FONT_ID },
    })
  })
})

describe('show defaults', () => {
  it('start from the app defaults and are saved', async () => {
    expect(await lib.getShowDefaults()).toEqual(DEFAULT_SHOW_DEFAULTS)
    await lib.saveShowDefaults({ ...DEFAULT_SHOW_DEFAULTS, musicFadeSeconds: 4 })
    expect((await lib.getShowDefaults()).musicFadeSeconds).toBe(4)
    await expect(
      lib.saveShowDefaults({ ...DEFAULT_SHOW_DEFAULTS, fadeSeconds: -1 }),
    ).rejects.toBeInstanceOf(Error)
  })

  it('fill what a stored value lacks, and ignore a corrupt one', async () => {
    await lib.db.settings.put({ key: 'show', value: { musicFadeSeconds: 7 } })
    expect(await lib.getShowDefaults()).toEqual({ ...DEFAULT_SHOW_DEFAULTS, musicFadeSeconds: 7 })
    await lib.db.settings.put({ key: 'show', value: { musicFadeSeconds: 'slow' } })
    expect(await lib.getShowDefaults()).toEqual(DEFAULT_SHOW_DEFAULTS)
  })
})

describe('library database upgrade to v4', () => {
  async function v3Database(name: string, scenes: Record<string, unknown>[]) {
    const v3 = new Dexie(name)
    v3.version(3).stores({
      units: 'id, kind, name',
      scenes: 'id, name',
      assets: 'id, role, kind, name',
      assetBlobs: 'id',
      effects: 'id, name',
      settings: 'key',
    })
    await v3.table('scenes').bulkPut(scenes)
    v3.close()
  }

  const oldScene = (id: string, name: string) => ({
    id,
    name,
    partyUnitIds: [],
    enemies: [],
    backgroundAssetId: null,
    audio: NO_AUDIO,
    layout: {},
    updatedAt: 0,
  })

  it('puts the existing scenes, as battles and by name, into one area', async () => {
    const name = `test-areas-upgrade-${++dbCount}`
    await v3Database(name, [oldScene('z', 'Zuffa'), oldScene('a', 'Agguato')])

    const upgraded = createLibrary(new LibraryDb(name))
    const [area] = await upgraded.listAreas()
    expect(area).toMatchObject({ name: LEGACY_SCENES_AREA_NAME, order: 0, coverAssetId: null })
    const scenes = await upgraded.listScenes(area!.id)
    expect(scenes.map((s) => [s.name, s.kind, s.order])).toEqual([
      ['Agguato', 'battle', 0],
      ['Zuffa', 'battle', 1],
    ])
    await upgraded.db.delete()
  })

  it('creates no area when there were no scenes', async () => {
    const name = `test-areas-upgrade-${++dbCount}`
    await v3Database(name, [])
    const upgraded = createLibrary(new LibraryDb(name))
    expect(await upgraded.listAreas()).toEqual([])
    await upgraded.db.delete()
  })
})

describe('library database upgrade to v5', () => {
  it('turns the old fades into one per picture and one per track', async () => {
    const name = `test-fades-upgrade-${++dbCount}`
    const v4 = new Dexie(name)
    v4.version(4).stores({
      units: 'id, kind, name',
      areas: 'id, order',
      scenes: 'id, areaId, [areaId+order], name',
      assets: 'id, role, kind, name',
      assetBlobs: 'id',
      effects: 'id, name',
      settings: 'key',
    })
    const base = { areaId: 'porto', updatedAt: 0 }
    const old = (id: string, order: number, audio: object, transitionSeconds: number | null) => ({
      ...base,
      id,
      order,
      name: id,
      kind: 'narrative',
      media: null,
      texts: [],
      audio,
      transitionSeconds,
    })
    const none = { fadeInSeconds: null, fadeOutSeconds: null, crossfadeSeconds: null }
    await v4.table('scenes').bulkPut([
      old('molo', 0, { ...none, assetId: 'sea', fadeInSeconds: 9, crossfadeSeconds: 4 }, 3),
      old('faro', 1, { ...none, assetId: null, fadeOutSeconds: 0 }, null),
      {
        ...base,
        id: 'agguato',
        order: 2,
        name: 'agguato',
        kind: 'battle',
        partyUnitIds: [],
        enemies: [],
        backgroundAssetId: null,
        musicAssetId: 'war',
        layout: {},
      },
    ])
    await v4.table('settings').put({
      key: 'show',
      value: { transitionSeconds: 2, fadeInSeconds: 1, fadeOutSeconds: 1, crossfadeSeconds: 6 },
    })
    v4.close()

    const upgraded = createLibrary(new LibraryDb(name))
    const [molo, faro, agguato] = await upgraded.listScenes('porto')
    expect(molo).toMatchObject({ fadeSeconds: 3, audio: singleTrack('sea', { fadeSeconds: 4 }) })
    expect(faro).toMatchObject({ fadeSeconds: null, audio: NO_AUDIO })
    expect(agguato).toMatchObject({ areaId: 'porto', audio: singleTrack('war'), fadeSeconds: null })
    expect(await upgraded.getShowDefaults()).toMatchObject({ fadeSeconds: 2, musicFadeSeconds: 6 })
    await upgraded.db.delete()
  })

  it('turns the video effects into compositions', async () => {
    const name = `test-effects-upgrade-${++dbCount}`
    const v6 = new Dexie(name)
    v6.version(6).stores({
      units: 'id, kind, name',
      areas: 'id, order',
      scenes: 'id, areaId, [areaId+order], name, kind',
      assets: 'id, role, kind, name',
      assetBlobs: 'id',
      effects: 'id, name',
      settings: 'key',
    })
    await v6.table('effects').put({
      id: 'black',
      name: 'Fiamma nera',
      videoAssetId: 'vid',
      durationMs: 1200,
      impactAt: 0.4,
      scale: 1.5,
      soundAssetId: 'boom',
      updatedAt: 7,
    })
    v6.close()

    const upgraded = createLibrary(new LibraryDb(name))
    const [effect] = await upgraded.listEffects()
    expect(effect).toMatchObject({ id: 'black', name: 'Fiamma nera', impactMs: 1000 })
    expect(effect?.clips.map((c) => c.id)).toEqual([
      'advance',
      'cast',
      'retreat',
      'visual',
      'sound',
    ])
    await upgraded.db.delete()
  })
})
