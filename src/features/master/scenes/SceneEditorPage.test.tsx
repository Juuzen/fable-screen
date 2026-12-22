import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { library } from '@/app/library/library'
import { battleStore, showStore } from '@/app/store'
import {
  NO_AUDIO,
  DEFAULT_FRAMING,
  createEncounter,
  createEmptyBattle,
  createEmptyShow,
  createNarrativeScene,
  createUnit,
  type Area,
} from '@/domain'
import { resolveSlots } from '@/features/display'

import { renderMaster } from '../renderMaster.test-utils'
import { useRegia } from '../stage/regiaStore'

const lyra = createUnit({ id: 'lyra', kind: 'party', name: 'Lyra', maxHp: 40 })
const goblin = createUnit({ id: 'gob', kind: 'enemy', name: 'Goblin', maxHp: 20, tag: 'Bestia' })

let porto: Area
let foresta: Area

async function reset() {
  localStorage.clear()
  battleStore.setState({ battle: createEmptyBattle(), lastError: null })
  showStore.setState({ show: createEmptyShow() })
  useRegia.setState({ areaId: null, sceneId: null })
  await Promise.all([library.db.units.clear(), library.db.scenes.clear(), library.db.areas.clear()])
  await Promise.all([library.saveUnit(lyra), library.saveUnit(goblin)])
  porto = await library.createArea('Porto')
  foresta = await library.createArea('Foresta')
}

describe('Battle scene editor', () => {
  beforeEach(reset)

  it('prepares a new battle from the Regia and loads it into the Battle page', async () => {
    const user = userEvent.setup()
    const router = renderMaster('/master/stage')
    await user.click(await screen.findByRole('button', { name: 'Nuovo incontro' }))
    const editor = await screen.findByRole('article', { name: 'Nuovo incontro' })

    const name = within(editor).getByLabelText("Nome dell'incontro")
    expect(name).toHaveFocus()
    await user.clear(name)
    await user.type(name, 'Agguato al porto')
    await user.click(await within(editor).findByRole('checkbox', { name: /Lyra/ }))
    await user.selectOptions(within(editor).getByLabelText('Aggiungi nemico'), 'Goblin (Bestia)')
    await user.click(within(editor).getByRole('button', { name: 'Uno in più: Goblin' }))
    expect(within(editor).getByText('1 PG · 2 nemici')).toBeInTheDocument()

    await waitFor(async () =>
      expect(await library.listScenes()).toMatchObject([
        {
          name: 'Agguato al porto',
          partyUnitIds: ['lyra'],
          enemies: [{ unitId: 'gob', count: 2 }],
        },
      ]),
    )

    await user.click(within(editor).getByRole('button', { name: 'Carica in Battaglia' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/battle'))
    expect(await screen.findByText(/Scena caricata: Agguato al porto/)).toBeInTheDocument()
    expect(battleStore.getState().battle.combatants.map((c) => c.name)).toEqual([
      'Lyra',
      'Goblin 1',
      'Goblin 2',
    ])
  }, 15_000) // the longest path of the Master: Regia, editor, Battle page

  it('a deleted enemy sheet disappears from the scene', async () => {
    await library.saveScene({
      id: 's',
      kind: 'battle',
      fadeSeconds: null,
      areaId: porto.id,
      order: 0,
      name: 'Bosco',
      partyUnitIds: [],
      enemies: [{ unitId: 'gob', count: 3 }],
      backgroundAssetId: null,
      audio: NO_AUDIO,
      intro: null,
      effects: [],
      transition: null,
      layout: {},
      updatedAt: 0,
    })
    await library.deleteUnit('gob')
    renderMaster('/master/scenes/s')
    const editor = await screen.findByRole('article', { name: 'Bosco' })
    expect(within(editor).getByText('Nessun nemico in questa scena.')).toBeInTheDocument()
  })

  it('lays out the sprites in the live preview, saves them and loads them on the field', async () => {
    await library.saveScene({
      id: 's',
      kind: 'battle',
      fadeSeconds: null,
      areaId: porto.id,
      order: 0,
      name: 'Bosco',
      partyUnitIds: ['lyra'],
      enemies: [{ unitId: 'gob', count: 2 }],
      backgroundAssetId: null,
      audio: NO_AUDIO,
      intro: null,
      effects: [],
      transition: null,
      layout: {},
      updatedAt: 0,
    })
    const user = userEvent.setup()
    renderMaster('/master/scenes/s')
    const editor = await screen.findByRole('article', { name: 'Bosco' })
    expect(await within(editor).findByText(/Formazione automatica/)).toBeInTheDocument()
    const open = within(editor).getByRole('button', { name: 'Apri anteprima live' })
    await user.click(open)

    const preview = await screen.findByRole('dialog', { name: 'Anteprima live' })
    const list = within(preview).getByRole('navigation', { name: 'Sprite della scena' })
    await user.click(within(list).getByRole('button', { name: /Goblin 2/ }))
    const inspector = within(preview).getByRole('complementary', { name: 'Proprietà dello sprite' })
    expect(within(inspector).getByRole('heading', { name: 'Goblin 2' })).toBeInTheDocument()

    // Keyboard: 10 px right, mirrored, one layer forward.
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}f{PageUp}')
    // Inspector: exact size.
    const scale = within(inspector).getByLabelText('Scala %')
    await user.clear(scale)
    await user.type(scale, '150{Enter}')
    expect(scale).not.toHaveFocus()

    const [, auto] = resolveSlots(
      [
        { placement: null, depth: null },
        { placement: null, depth: null },
      ],
      'enemy',
    )
    await waitFor(async () =>
      expect((await library.listEncounters())[0]?.layout).toEqual({
        'enemy:gob:2': {
          transform: { x: auto!.x + 10, y: auto!.y, scale: 1.5, rotation: 0 },
          depth: 1,
          flip: true,
        },
      }),
    )

    // Esc deselects, then closes; focus goes back to where the GM opened it.
    await user.keyboard('{Escape}{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(open).toHaveFocus()
    expect(within(editor).getByText(/1 sprite disposto a mano/)).toBeInTheDocument()

    await user.click(within(editor).getByRole('button', { name: 'Carica in Battaglia' }))
    await waitFor(() => {
      const goblin2 = battleStore.getState().battle.combatants.find((c) => c.name === 'Goblin 2')
      expect(goblin2).toMatchObject({ placement: { scale: 1.5 }, depth: 1, flipSprite: true })
    })
  })

  it('restores the default layout, keeping the mirroring', async () => {
    const transform = { x: 300, y: 600, scale: 2, rotation: 15 }
    await library.saveScene({
      id: 's',
      kind: 'battle',
      fadeSeconds: null,
      areaId: porto.id,
      order: 0,
      name: 'Bosco',
      partyUnitIds: ['lyra'],
      enemies: [{ unitId: 'gob', count: 1 }],
      backgroundAssetId: null,
      audio: NO_AUDIO,
      intro: null,
      effects: [],
      transition: null,
      layout: {
        'enemy:gob:1': { transform, depth: 2, flip: true },
        'party:lyra': { transform: { ...transform, x: 1500 }, depth: null, flip: false },
      },
      updatedAt: 0,
    })
    const user = userEvent.setup()
    renderMaster('/master/scenes/s')
    const editor = await screen.findByRole('article', { name: 'Bosco' })
    expect(await within(editor).findByText(/2 sprite disposti a mano/)).toBeInTheDocument()
    await user.click(within(editor).getByRole('button', { name: 'Ripristina layout di default' }))
    await user.click(within(editor).getByRole('button', { name: /Conferma: tutti in formazione/ }))
    await waitFor(async () =>
      expect((await library.listEncounters())[0]?.layout).toEqual({
        'enemy:gob:1': { transform: null, depth: null, flip: true },
      }),
    )
    expect(await within(editor).findByText(/Formazione automatica/)).toBeInTheDocument()
  })
})

describe('Narrative scene editor', () => {
  beforeEach(async () => {
    await reset()
    await library.addScene(createNarrativeScene('molo', 'Molo'), porto.id)
    await library.addScene(createEncounter('agguato', 'Agguato'), porto.id)
  })

  it('saves name and transition by itself and sends the scene on air', async () => {
    const user = userEvent.setup()
    renderMaster('/master/scenes/molo')
    const editor = await screen.findByRole('article', { name: 'Molo' })
    expect(screen.getByRole('heading', { name: 'Scena' })).toBeInTheDocument()

    const name = within(editor).getByLabelText('Nome della scena')
    expect(name).not.toHaveFocus()
    await user.clear(name)
    expect(within(editor).getByText('Serve un nome.')).toBeInTheDocument()
    await user.type(name, "Il molo all'alba")
    await user.selectOptions(within(editor).getByLabelText('Dissolvenza in entrata'), '3 s')
    await waitFor(async () =>
      expect(await library.getScene('molo')).toMatchObject({
        name: "Il molo all'alba",
        fadeSeconds: 3,
      }),
    )

    await user.click(within(editor).getByRole('button', { name: 'Manda in onda' }))
    await waitFor(() =>
      expect(showStore.getState().show.live).toMatchObject({
        sceneId: 'molo',
        name: "Il molo all'alba",
        fadeSeconds: 3,
      }),
    )
    expect(within(editor).getByRole('button', { name: 'In onda ora' })).toBeDisabled()
  })

  it('a new scene focuses its name', async () => {
    renderMaster('/master/scenes/molo?new=1')
    expect(await screen.findByLabelText('Nome della scena')).toHaveFocus()
  })

  it('moves the scene to another area and goes back to the Regia with it selected', async () => {
    const user = userEvent.setup()
    const router = renderMaster('/master/scenes/molo')
    await screen.findByRole('article', { name: 'Molo' })
    await user.selectOptions(await screen.findByLabelText('Area'), 'Foresta')
    await waitFor(async () => expect((await library.getScene('molo'))?.areaId).toBe(foresta.id))

    await user.click(screen.getByRole('link', { name: 'Torna alla Regia' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/stage'))
    expect(await screen.findByRole('heading', { name: 'Foresta' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: 'Scene di Foresta' })
    expect(within(list).getByRole('button', { name: 'Molo' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('deleting the scene goes back to the Regia', async () => {
    const user = userEvent.setup()
    const router = renderMaster('/master/scenes/molo')
    const editor = await screen.findByRole('article', { name: 'Molo' })
    await user.click(within(editor).getByRole('button', { name: 'Elimina scena' }))
    await user.click(within(editor).getByRole('button', { name: 'Conferma: elimina Molo' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/stage'))
    expect(await library.getScene('molo')).toBeUndefined()
  })

  it('says so when the scene no longer exists', async () => {
    renderMaster('/master/scenes/gone')
    expect(await screen.findByText('Questa scena non esiste più.')).toBeInTheDocument()
  })
})

describe('Narrative scene texts', () => {
  beforeEach(async () => {
    await reset()
    await library.addScene(createNarrativeScene('molo', 'Molo'), porto.id)
  })

  const savedTexts = async () => {
    const scene = await library.getScene('molo')
    return scene?.kind === 'narrative' ? scene.texts : []
  }

  it('adds a text, styles it, places it on the stage and saves it', async () => {
    const user = userEvent.setup()
    renderMaster('/master/scenes/molo')
    const editor = await screen.findByRole('article', { name: 'Molo' })
    const texts = within(editor).getByRole('region', { name: 'Testi' })

    await user.click(within(texts).getByRole('button', { name: 'Aggiungi testo' }))
    const inspector = within(texts).getByRole('region', { name: 'Testo 1' })
    const words = within(inspector).getByRole('textbox', { name: 'Testo' })
    await user.clear(words)
    await user.type(words, 'Porto di Nerea')
    await user.selectOptions(within(inspector).getByLabelText('Font'), 'Uncial Antiqua')
    fireEvent.change(within(inspector).getByLabelText('Grandezza'), { target: { value: '96' } })
    await user.click(within(inspector).getByRole('button', { name: 'A sinistra' }))
    await user.click(within(inspector).getByRole('switch', { name: 'Contorno' }))
    await user.click(within(inspector).getByRole('switch', { name: /^Compare con la scena/ }))
    await user.selectOptions(within(inspector).getByLabelText('Si nasconde'), 'Dopo 8 s')

    // On the stage: focus the text and nudge it with the arrows.
    const onStage = within(editor).getByRole('button', { name: /^Testo 1: Porto di Nerea/ })
    onStage.focus()
    await user.keyboard('{ArrowRight}{Shift>}{ArrowUp}{/Shift}')

    await waitFor(async () =>
      expect(await savedTexts()).toEqual([
        expect.objectContaining({
          text: 'Porto di Nerea',
          style: expect.objectContaining({
            fontId: 'builtin:uncial',
            sizePx: 96,
            align: 'left',
            outline: true,
          }),
          anchor: 'left',
          position: { x: 961, y: 854 },
          autoShow: false,
          autoHideSeconds: 8,
        }),
      ]),
    )
    expect(within(texts).getByRole('button', { name: /Porto di Nerea.*nascosto/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('deletes a text and picks the next one', async () => {
    const user = userEvent.setup()
    renderMaster('/master/scenes/molo')
    const texts = await screen.findByRole('region', { name: 'Testi' })
    await user.click(within(texts).getByRole('button', { name: 'Aggiungi testo' }))
    await user.click(within(texts).getByRole('button', { name: 'Aggiungi testo' }))
    await waitFor(async () => expect(await savedTexts()).toHaveLength(2))
    const second = (await savedTexts())[1]!

    await user.click(within(texts).getByRole('button', { name: /^1 ?Nuovo testo/ }))
    await user.click(within(texts).getByRole('button', { name: 'Elimina testo' }))
    await waitFor(async () => expect(await savedTexts()).toEqual([second]))
    expect(within(texts).getByRole('region', { name: 'Testo 1' })).toBeInTheDocument()
  })
})

describe('Narrative scene audio', () => {
  beforeEach(async () => {
    await reset()
    await library.addScene(createNarrativeScene('molo', 'Molo'), porto.id)
  })

  it('adds the music and sets its fade', async () => {
    const theme = await library.addAsset({
      name: 'Tema del porto',
      blob: new Blob(['x'], { type: 'audio/ogg' }),
      role: 'music',
    })
    const user = userEvent.setup()
    renderMaster('/master/scenes/molo')
    const editor = await screen.findByRole('article', { name: 'Molo' })
    const music = await within(editor).findByRole('region', { name: 'Musica' })
    await user.click(within(music).getByRole('button', { name: 'Aggiungi musica' }))
    await user.click(await within(music).findByRole('button', { name: 'Tema del porto' }))
    const row = await within(music).findByRole('listitem', { name: 'Tema del porto' })
    // The first track starts with the scene.
    expect(within(row).getByRole('button', { name: /parte da sola/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(within(row).getByRole('button', { name: 'Impostazioni di Tema del porto' }))
    const fade = within(row).getByLabelText('Dissolvenza')
    expect(fade).toHaveDisplayValue('Predefinita (2 s)')
    await user.selectOptions(fade, '5 s')

    await waitFor(async () => {
      const scene = await library.getScene('molo')
      expect(scene?.audio.music).toMatchObject([
        { assetId: theme.id, settings: { fadeSeconds: 5 } },
      ])
      expect(scene?.audio.defaultMusicId).toBe(scene?.audio.music[0]?.id)
    })
  })

  it('a video scene can play its own sound', async () => {
    const sea = await library.addAsset({
      name: 'Mare',
      blob: new Blob(['x'], { type: 'video/mp4' }),
      role: 'background',
    })
    const scene = await library.getScene('molo')
    await library.saveScene({
      ...scene!,
      media: { assetId: sea.id, videoAudio: false, framing: DEFAULT_FRAMING },
    })
    const user = userEvent.setup()
    renderMaster('/master/scenes/molo')
    const editor = await screen.findByRole('article', { name: 'Molo' })
    const toggle = await within(editor).findByRole('switch', { name: /Suono del video/ })
    await user.click(toggle)
    await waitFor(async () =>
      expect(await library.getScene('molo')).toMatchObject({
        media: { assetId: sea.id, videoAudio: true, framing: DEFAULT_FRAMING },
      }),
    )
  })

  it('writes the title block, places it and shows it from the Regia with 0', async () => {
    const user = userEvent.setup()
    renderMaster('/master/scenes/molo')
    const editor = await screen.findByRole('article', { name: 'Molo' })
    const section = within(editor).getByRole('region', { name: 'Titolo e sottotitolo' })
    expect(within(section).queryByText('Permanenza')).not.toBeInTheDocument()

    await user.type(within(section).getByLabelText('Titolo'), 'Porto')
    await user.click(within(section).getByRole('button', { name: 'In alto a destra' }))
    await user.selectOptions(within(section).getByLabelText('Permanenza'), 'manual')
    const block = within(editor).getByTestId('stage-text-heading')
    block.focus()
    await user.keyboard('{ArrowLeft}')
    await waitFor(async () =>
      expect(await library.getScene('molo')).toMatchObject({
        heading: {
          title: 'Porto',
          stay: 'manual',
          place: { anchor: 'top-right', position: { x: 1823, y: 96 } },
          color: null,
        },
      }),
    )
  })
})
