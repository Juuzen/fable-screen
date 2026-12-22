import { zipSync, strToU8 } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  singleTrack,
  DEFAULT_FRAMING,
  createEncounter,
  createDefaultSoundSettings,
  createNarrativeScene,
  createTextOverlay,
  createUnit,
  assetsIn,
  customEffectRef,
  DEFAULT_SHOW_DEFAULTS,
  enemyLayoutKey,
  fontAssetRef,
  partyLayoutKey,
  type Encounter,
  type NarrativeScene,
} from '@/domain'
import { mapEffectAssets, simpleEffect } from '@/effects'
import { LibraryDb } from '@/infra/library/libraryDb'

import { createLibrary, type Library } from '../library'
import { exportLibrary, slugify } from './exportLibrary'
import { FableFileError, unpackFable } from './fableFile'
import { importFable, previewImport } from './importLibrary'

let dbCount = 0
const open = () => createLibrary(new LibraryDb(`test-transfer-${++dbCount}`), () => 5000)
let source: Library
let target: Library

const file = (text: string, type: string) => new Blob([text], { type })

/** Porto (a narrative scene with picture, music, a text in an uploaded font, and a battle). */
async function seedPorto(lib: Library) {
  const cover = await lib.addAsset({
    name: 'Copertina',
    blob: file('cover', 'image/png'),
    role: 'background',
  })
  const dawn = await lib.addAsset({
    name: 'Alba',
    blob: file('dawn', 'image/png'),
    role: 'background',
  })
  const theme = await lib.addAsset({
    name: 'Tema',
    blob: file('theme', 'audio/ogg'),
    role: 'music',
  })
  const font = await lib.addAsset({
    name: 'Pergamena',
    blob: file('font', ''),
    fileName: 'pergamena.ttf',
    role: 'font',
  })
  const sprite = await lib.addAsset({ name: 'Goblin', blob: file('gob', 'image/png'), role: 'art' })
  const flame = await lib.addAsset({
    name: 'Fiamma',
    blob: file('flame', 'video/webm'),
    role: 'effect',
  })
  const unused = await lib.addAsset({
    name: 'Altro',
    blob: file('other', 'image/png'),
    role: 'art',
  })

  await lib.saveEffect(
    simpleEffect('fiamma', 'Fiamma nera', `video:${flame.id}`, { durationMs: 1000, impactAt: 0.5 }),
  )
  const goblin = createUnit({
    id: 'gob',
    kind: 'enemy',
    name: 'Goblin',
    maxHp: 20,
    spriteAssetId: sprite.id,
    abilities: [
      {
        id: 'a1',
        name: 'Fuoco',
        effect: customEffectRef('fiamma'),
        soundAssetId: null,
        element: null,
        iterations: null,
        kind: 'damage',
        statuses: [],
        mpCostHint: null,
        amountHint: null,
      },
    ],
  })
  const lyra = createUnit({ id: 'lyra', kind: 'party', name: 'Lyra', maxHp: 40 })
  const loner = createUnit({ id: 'loner', kind: 'party', name: 'Solitario', maxHp: 10 })
  await Promise.all([lib.saveUnit(goblin), lib.saveUnit(lyra), lib.saveUnit(loner)])

  const porto = await lib.createArea('Porto di Nerea', cover.id)
  const other = await lib.createArea('Foresta')
  const molo = createNarrativeScene('molo', 'Il molo') as NarrativeScene
  await lib.addScene(
    {
      ...molo,
      media: { assetId: dawn.id, videoAudio: false, framing: DEFAULT_FRAMING },
      audio: singleTrack(theme.id),
      texts: [
        {
          ...createTextOverlay('title', 'Porto di Nerea'),
          style: { ...createTextOverlay('x').style, fontId: fontAssetRef(font.id) },
        },
      ],
    },
    porto.id,
  )
  const ambush = createEncounter('agguato', 'Agguato') as Encounter
  await lib.addScene(
    {
      ...ambush,
      partyUnitIds: ['lyra'],
      enemies: [{ unitId: 'gob', count: 2 }],
      layout: {
        [partyLayoutKey('lyra')]: { transform: null, depth: null, flip: true },
        [enemyLayoutKey('gob', 2)]: { transform: null, depth: 3, flip: false },
      },
    },
    porto.id,
  )
  await lib.addScene(createNarrativeScene('radura', 'Radura'), other.id)
  return { porto, other, cover, dawn, theme, font, sprite, flame, unused }
}

beforeEach(() => {
  source = open()
  target = open()
})

afterEach(async () => {
  await Promise.all([source.db.delete(), target.db.delete()])
})

describe('export', () => {
  it('packs an area with its scenes and only what they use', async () => {
    const { porto, unused } = await seedPorto(source)
    const { manifest, fileName, bytes } = await exportLibrary(
      { kind: 'areas', areaIds: [porto.id] },
      { library: source, now: () => Date.UTC(2026, 11, 7) },
    )
    expect(fileName).toBe('porto-di-nerea.fable')
    expect(manifest.areas.map((a) => a.name)).toEqual(['Porto di Nerea'])
    expect(manifest.scenes.map((s) => s.name).sort()).toEqual(['Agguato', 'Il molo'])
    expect(manifest.units.map((u) => u.name).sort()).toEqual(['Goblin', 'Lyra'])
    expect(manifest.effects.map((e) => e.name)).toEqual(['Fiamma nera'])
    expect(manifest.assets.map((a) => a.name).sort()).toEqual([
      'Alba',
      'Copertina',
      'Fiamma',
      'Goblin',
      'Pergamena',
      'Tema',
    ])
    expect(manifest.assets.some((a) => a.id === unused.id)).toBe(false)
    expect(manifest.settings).toBeNull()
    expect(unpackFable(bytes).files.size).toBe(6)
  })

  it('a backup brings everything, with the settings', async () => {
    await seedPorto(source)
    await source.saveShowDefaults({ ...DEFAULT_SHOW_DEFAULTS, fadeSeconds: 3 })
    const { manifest, fileName } = await exportLibrary(
      { kind: 'backup' },
      { library: source, now: () => Date.UTC(2026, 11, 7) },
    )
    expect(fileName).toBe('fable-screen-backup-2026-12-07.fable')
    expect(manifest.areas).toHaveLength(2)
    expect(manifest.scenes).toHaveLength(3)
    expect(manifest.units).toHaveLength(3)
    expect(manifest.assets).toHaveLength(7)
    expect(manifest.settings?.show.fadeSeconds).toBe(3)
  })

  it('names files without accents or symbols', () => {
    expect(slugify("L'Isola di Città Bianca!")).toBe('l-isola-di-citta-bianca')
    expect(slugify('???')).toBe('area')
  })
})

describe('import', () => {
  it('round-trips an area into another library, with new ids and every reference followed', async () => {
    const seeded = await seedPorto(source)
    const { bytes } = await exportLibrary(
      { kind: 'areas', areaIds: [seeded.porto.id] },
      { library: source },
    )
    const existing = await target.createArea('Già qui')
    const contents = unpackFable(bytes)
    expect(previewImport(contents)).toMatchObject({
      scope: 'areas',
      areas: ['Porto di Nerea'],
      scenes: 2,
      units: 2,
      assets: 6,
      hasSettings: false,
    })

    const result = await importFable(contents, {}, { library: target })
    expect(result).toMatchObject({
      scenes: 2,
      units: { added: 2, reused: 0 },
      effects: { added: 1, reused: 0 },
      assets: { added: 6, reused: 0 },
    })

    const areas = await target.listAreas()
    expect(areas.map((a) => a.name)).toEqual(['Già qui', 'Porto di Nerea'])
    const area = areas[1]!
    expect(area.id).not.toBe(seeded.porto.id)
    expect(area.order).toBeGreaterThan(existing.order)
    const cover = await target.getAsset(area.coverAssetId!)
    expect(cover?.name).toBe('Copertina')
    expect(await (await target.getAssetBlob(cover!.id))!.text()).toBe('cover')

    const scenes = await target.listScenes(area.id)
    const molo = scenes.find((s) => s.name === 'Il molo') as NarrativeScene
    expect((await target.getAsset(molo.media!.assetId))?.name).toBe('Alba')
    expect((await target.getAsset(molo.audio.music[0]!.assetId))?.name).toBe('Tema')
    const fontRef = molo.texts[0]!.style.fontId
    expect((await target.getAsset(fontRef.slice('asset:'.length)))?.name).toBe('Pergamena')

    const battle = scenes.find((s) => s.name === 'Agguato') as Encounter
    const enemies = await target.listUnits('enemy')
    const party = await target.listUnits('party')
    const goblin = enemies[0]!
    const lyra = party[0]!
    expect(battle.partyUnitIds).toEqual([lyra.id])
    expect(battle.enemies).toEqual([{ unitId: goblin.id, count: 2 }])
    expect(Object.keys(battle.layout).sort()).toEqual(
      [enemyLayoutKey(goblin.id, 2), partyLayoutKey(lyra.id)].sort(),
    )
    expect((await target.getAsset(goblin.spriteAssetId!))?.name).toBe('Goblin')
    const [effect] = await target.listEffects()
    expect(goblin.abilities[0]?.effect).toBe(customEffectRef(effect!.id))
    const [videoId] = assetsIn(mapEffectAssets, effect!)
    expect((await target.getAsset(videoId!))?.name).toBe('Fiamma')
  })

  it('importing the same area again stores no file, sheet or effect twice', async () => {
    const seeded = await seedPorto(source)
    const { bytes } = await exportLibrary(
      { kind: 'areas', areaIds: [seeded.porto.id] },
      { library: source },
    )
    await importFable(unpackFable(bytes), {}, { library: target })
    const again = await importFable(unpackFable(bytes), {}, { library: target })

    expect(again).toMatchObject({
      units: { added: 0, reused: 2 },
      effects: { added: 0, reused: 1 },
      assets: { added: 0, reused: 6 },
    })
    expect(await target.listAssets()).toHaveLength(6)
    expect(await target.listEffects()).toHaveLength(1)
    // The areas and scenes come twice: the GM asked for them twice.
    expect(await target.listAreas()).toHaveLength(2)
  })

  it('takes one effect, with its files and nothing else, to another library', async () => {
    await seedPorto(source)
    const [effect] = await source.listEffects()
    const { bytes, fileName } = await exportLibrary(
      { kind: 'effects', effectIds: [effect!.id] },
      { library: source },
    )
    expect(fileName).toBe('fiamma-nera.fable')
    const result = await importFable(unpackFable(bytes), {}, { library: target })
    expect(result).toMatchObject({
      areaIds: [],
      scenes: 0,
      effects: { added: 1 },
      assets: { added: 1 },
    })
    const [copy] = await target.listEffects()
    expect(copy).toMatchObject({ name: 'Fiamma nera', impactMs: effect!.impactMs })
    const [videoId] = assetsIn(mapEffectAssets, copy!)
    expect((await target.getAsset(videoId!))?.name).toBe('Fiamma')
  })

  it('reuses files the library already has, by their content', async () => {
    const seeded = await seedPorto(source)
    await target.addAsset({
      name: 'La mia alba',
      blob: file('dawn', 'image/png'),
      role: 'background',
    })
    const { bytes } = await exportLibrary(
      { kind: 'areas', areaIds: [seeded.porto.id] },
      { library: source },
    )
    const result = await importFable(unpackFable(bytes), {}, { library: target })
    expect(result.assets).toEqual({ added: 5, reused: 1 })
    const [area] = await target.listAreas()
    const molo = (await target.listScenes(area!.id)).find(
      (s) => s.name === 'Il molo',
    ) as NarrativeScene
    expect((await target.getAsset(molo.media!.assetId))?.name).toBe('La mia alba')
  })

  it('a backup brings its settings only when asked', async () => {
    const seeded = await seedPorto(source)
    await source.saveSoundSettings({
      ...createDefaultSoundSettings(),
      outcomes: {
        victory: { assetId: seeded.theme.id, loop: false },
        defeat: { assetId: null, loop: true },
      },
    })
    await source.saveShowDefaults({ ...DEFAULT_SHOW_DEFAULTS, fadeSeconds: 4 })
    const { bytes } = await exportLibrary({ kind: 'backup' }, { library: source })

    await importFable(unpackFable(bytes), {}, { library: target })
    expect((await target.getShowDefaults()).fadeSeconds).toBe(DEFAULT_SHOW_DEFAULTS.fadeSeconds)

    const result = await importFable(unpackFable(bytes), { settings: true }, { library: target })
    expect(result.settings).toBe(true)
    expect((await target.getShowDefaults()).fadeSeconds).toBe(4)
    const victory = (await target.getSoundSettings()).outcomes.victory.assetId
    expect((await target.getAsset(victory!))?.name).toBe('Tema')
  })
})

describe('reading a .fable file', () => {
  it('reads files of the first version, with their old fades and effects', () => {
    const scene = {
      ...createNarrativeScene('molo', 'Molo'),
      areaId: 'porto',
      order: 0,
      updatedAt: 0,
      audio: { assetId: 'sea', fadeInSeconds: 1, fadeOutSeconds: null, crossfadeSeconds: 5 },
      transitionSeconds: 3,
      fadeSeconds: undefined,
    }
    const show = { transitionSeconds: 2, fadeInSeconds: 1, fadeOutSeconds: 1, crossfadeSeconds: 7 }
    const old = {
      format: 'fable-screen',
      version: 1,
      scope: 'backup',
      exportedAt: 0,
      areas: [{ id: 'porto', name: 'Porto', coverAssetId: null, order: 0, updatedAt: 0 }],
      scenes: [scene],
      units: [],
      effects: [
        {
          id: 'e',
          name: 'Fiamma',
          videoAssetId: 'v',
          durationMs: 1000,
          impactAt: 0.5,
          scale: 1,
          soundAssetId: null,
          updatedAt: 0,
        },
      ],
      assets: [],
      settings: { sounds: createDefaultSoundSettings(), show },
    }
    const { manifest } = unpackFable(zipSync({ 'manifest.json': strToU8(JSON.stringify(old)) }))
    expect(manifest.scenes[0]).toMatchObject({
      fadeSeconds: 3,
      audio: singleTrack('sea', { fadeSeconds: 5 }),
    })
    expect(manifest.settings?.show).toMatchObject({ fadeSeconds: 2, musicFadeSeconds: 7 })
    expect(manifest.effects[0]?.clips.at(-1)).toMatchObject({ source: 'video:v' })
  })

  it('refuses what is not one', () => {
    const problem = (bytes: Uint8Array) => {
      try {
        unpackFable(bytes)
      } catch (error) {
        return error instanceof FableFileError ? error.problem : 'other'
      }
      return null
    }
    expect(problem(strToU8('not a zip at all'))).toBe('notFable')
    expect(problem(zipSync({ 'readme.txt': strToU8('hi') }))).toBe('notFable')
    expect(problem(zipSync({ 'manifest.json': strToU8('{oops') }))).toBe('invalid')
    const manifest = (patch: object) =>
      zipSync({
        'manifest.json': strToU8(
          JSON.stringify({
            format: 'fable-screen',
            version: 1,
            scope: 'areas',
            exportedAt: 0,
            areas: [],
            scenes: [],
            units: [],
            effects: [],
            assets: [],
            settings: null,
            ...patch,
          }),
        ),
      })
    expect(problem(manifest({}))).toBeNull()
    expect(problem(manifest({ version: 99 }))).toBe('newer')
    expect(problem(manifest({ areas: [{ id: 'x' }] }))).toBe('invalid')
    expect(
      problem(
        manifest({
          assets: [
            {
              id: 'gone',
              name: 'Gone',
              kind: 'image',
              role: 'art',
              mime: 'image/png',
              size: 1,
              width: null,
              height: null,
              durationMs: null,
              createdAt: 0,
            },
          ],
        }),
      ),
    ).toBe('missingFile')
  })
})
