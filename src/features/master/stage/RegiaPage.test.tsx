import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { library } from '@/app/library/library'
import { battleStore, showStore } from '@/app/store'
import {
  singleTrack,
  createEncounter,
  createEmptyBattle,
  createEmptyShow,
  createNarrativeScene,
  createTextOverlay,
  createUnit,
  type Area,
} from '@/domain'

import { renderMaster } from '../renderMaster.test-utils'
import { useRegia } from './regiaStore'

const goblin = createUnit({ id: 'gob', kind: 'enemy', name: 'Goblin', maxHp: 20 })

let porto: Area
let foresta: Area

async function seed() {
  porto = await library.createArea('Porto')
  foresta = await library.createArea('Foresta')
  await library.addScene(createNarrativeScene('molo', 'Molo'), porto.id)
  await library.addScene(createNarrativeScene('taverna', 'Taverna'), porto.id)
  const agguato = createEncounter('agguato', 'Agguato')
  if (agguato.kind === 'battle') agguato.enemies = [{ unitId: 'gob', count: 2 }]
  await library.addScene(agguato, porto.id)
  await library.addScene(createNarrativeScene('radura', 'Radura'), foresta.id)
}

const live = () => showStore.getState().show
const sceneList = () => screen.findByRole('list', { name: /^Scene di / })
const card = async (name: string) => within(await sceneList()).getByRole('button', { name })

describe('Regia', () => {
  beforeEach(async () => {
    localStorage.clear()
    battleStore.setState({ battle: createEmptyBattle(), lastError: null })
    showStore.setState({ show: createEmptyShow() })
    useRegia.setState({ areaId: null, sceneId: null })
    await Promise.all([
      library.db.areas.clear(),
      library.db.scenes.clear(),
      library.db.units.clear(),
    ])
    await library.saveUnit(goblin)
    await seed()
  })

  it('lists the areas with their scene counts and opens the first one', async () => {
    renderMaster('/master/stage')
    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    expect(await within(areas).findByRole('button', { name: /^Porto.*3 scene/ })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(within(areas).getByRole('button', { name: /^Foresta.*1 scena/ })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Porto' })).toBeInTheDocument()
    expect(within(await sceneList()).getAllByRole('listitem')).toHaveLength(3)

    await userEvent.setup().click(within(areas).getByRole('button', { name: /^Foresta/ }))
    expect(await screen.findByRole('heading', { name: 'Foresta' })).toBeInTheDocument()
    expect(await card('Radura')).toBeInTheDocument()
  })

  it('selecting a scene previews it; only "Manda in onda" changes the player screen', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await user.click(await card('Taverna'))
    expect(await card('Taverna')).toHaveAttribute('aria-current', 'true')
    expect(live().live).toBeNull()

    await user.click(screen.getByRole('button', { name: /^Manda in onda/ }))
    await waitFor(() => expect(live().live?.sceneId).toBe('taverna'))
    expect(live().cue).toBe(1)

    // The card on air carries the tag; the button says it is already there.
    expect(within(await sceneList()).getByText('IN ONDA')).toBeInTheDocument()
    expect(await card('Taverna')).toHaveAccessibleDescription('IN ONDA nessuna immagine')
    expect(await card('Molo')).toHaveAccessibleDescription('nessuna immagine')
    expect(screen.getByRole('button', { name: /In onda ora/ })).toBeDisabled()
    expect(screen.getByText('Qui c’è la scena in onda')).toBeInTheDocument()
  })

  it('double click and Enter on a card send it on air', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await user.dblClick(await card('Molo'))
    await waitFor(() => expect(live().live?.sceneId).toBe('molo'))

    ;(await card('Taverna')).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(live().live?.sceneId).toBe('taverna'))
  })

  it('opens with a scene ready to go on air: the one after the scene on air', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    expect(await card('Molo')).toHaveAttribute('aria-current', 'true')

    // Enter on the page sends it; then the next one is ready.
    await user.keyboard('{Enter}')
    await waitFor(() => expect(live().live?.sceneId).toBe('molo'))
    expect(await card('Taverna')).toHaveAttribute('aria-current', 'true')
  })

  it('an empty area keeps "Manda in onda" in its place, disabled', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    await user.click(within(areas).getByRole('button', { name: 'Nuova' }))
    await user.type(screen.getByLabelText("Nome dell'area"), 'Città{Enter}')
    await screen.findByRole('heading', { name: 'Città' })
    const preview = screen.getByRole('region', { name: 'Anteprima' })
    expect(within(preview).getByRole('button', { name: 'Manda in onda' })).toBeDisabled()
  })

  it('arrows walk the scenes, Enter sends the selected one, B covers the screen', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await sceneList()

    // Molo is selected to begin with.
    await user.keyboard('{ArrowDown}')
    expect(await card('Taverna')).toHaveFocus()
    expect(useRegia.getState().sceneId).toBe('taverna')
    await user.keyboard('{ArrowDown}')
    expect(await card('Agguato')).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(await card('Molo')).toHaveFocus()
    expect(useRegia.getState().sceneId).toBe('molo')

    ;(document.activeElement as HTMLElement).blur()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(live().live?.sceneId).toBe('molo'))

    await user.keyboard('b')
    expect(live().blackout.on).toBe(true)
    expect(screen.getByRole('button', { name: 'Schermo nero' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.keyboard('B')
    expect(live().blackout.on).toBe(false)
  })

  it('shortcuts stay off while typing', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    await user.click(within(areas).getByRole('button', { name: 'Nuova' }))
    await user.type(screen.getByLabelText("Nome dell'area"), 'Bosco')
    expect(live().blackout.on).toBe(false)
    expect(useRegia.getState().sceneId).toBeNull()
  })

  it('creates an area and opens it', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    await user.click(within(areas).getByRole('button', { name: 'Nuova' }))
    await user.type(screen.getByLabelText("Nome dell'area"), 'Città{Enter}')

    expect(await screen.findByRole('heading', { name: 'Città' })).toBeInTheDocument()
    expect(screen.getByText(/Nessuna scena in quest'area/)).toBeInTheDocument()
    expect((await library.listAreas()).map((a) => a.name)).toEqual(['Porto', 'Foresta', 'Città'])
  })

  it('renames an area and deletes another with its scenes', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    await user.click(await within(areas).findByRole('button', { name: 'Modifica Porto' }))
    const name = within(areas).getByLabelText("Nome dell'area")
    await user.clear(name)
    await user.type(name, 'Porto vecchio{Enter}')
    await waitFor(async () => expect((await library.getArea(porto.id))?.name).toBe('Porto vecchio'))

    await user.click(within(areas).getByRole('button', { name: 'Modifica Foresta' }))
    await user.click(within(areas).getByRole('button', { name: 'Elimina area' }))
    await user.click(within(areas).getByRole('button', { name: 'Elimina anche le scene' }))
    await waitFor(async () => expect(await library.listAreas()).toHaveLength(1))
    expect(await library.getScene('radura')).toBeUndefined()
  })

  it('keeps the scenes of a deleted area under "Senza area"', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    expect(within(areas).queryByRole('button', { name: /^Senza area/ })).not.toBeInTheDocument()
    await user.click(await within(areas).findByRole('button', { name: 'Modifica Foresta' }))
    await user.click(within(areas).getByRole('button', { name: 'Elimina area' }))
    await user.click(within(areas).getByRole('button', { name: 'Tieni le scene' }))
    await user.click(await within(areas).findByRole('button', { name: /^Senza area.*1 scena/ }))
    expect(await card('Radura')).toBeInTheDocument()
  })

  it('recalls an encounter that is in no area: I, a few letters, Enter, and it is prepared', async () => {
    await library.moveScene('agguato', null, 0)
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await card('Molo')
    expect(within(await sceneList()).queryByRole('button', { name: 'Agguato' })).toBeNull()

    await user.keyboard('i')
    const picker = await screen.findByRole('dialog', { name: 'Richiama incontro' })
    await user.type(within(picker).getByLabelText('Cerca un incontro'), 'agg{Enter}')
    await waitFor(() => expect(battleStore.getState().battle.combatants).toHaveLength(2))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    const preview = screen.getByRole('region', { name: 'Anteprima' })
    await user.click(await within(preview).findByRole('button', { name: 'Inizia battaglia' }))
    expect(live().mode).toBe('battle')
  })

  it('a new scene opens in its editor', async () => {
    const user = userEvent.setup()
    const router = renderMaster('/master/stage')
    await user.click(await screen.findByRole('button', { name: 'Nuova scena' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/master\/scenes\/.+/))
    expect(router.state.location.search).toBe('?new=1')
    expect(await screen.findByLabelText('Nome della scena')).toHaveFocus()
    expect((await library.listScenes(porto.id)).map((s) => s.name)).toEqual([
      'Molo',
      'Taverna',
      'Agguato',
      'Nuova scena',
    ])
  })

  it('prepares a battle while the scene stays on air, then starts it', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await user.dblClick(await card('Molo'))
    await waitFor(() => expect(live().live?.sceneId).toBe('molo'))

    await user.click(await card('Agguato'))
    const preview = screen.getByRole('region', { name: 'Anteprima' })
    await user.click(await within(preview).findByRole('button', { name: 'Prepara la battaglia' }))
    await waitFor(() =>
      expect(battleStore.getState().battle.combatants.map((c) => c.name)).toEqual([
        'Goblin 1',
        'Goblin 2',
      ]),
    )
    expect(live().mode).toBe('scene')

    await user.click(await within(preview).findByRole('button', { name: 'Inizia battaglia' }))
    expect(battleStore.getState().battle.phase).toBe('active')
    expect(live().mode).toBe('battle')

    // Back to the scene and again to the battle, from the on-air window.
    const show = screen.getByRole('group', { name: 'Cosa mostrare' })
    await user.click(within(show).getByRole('button', { name: 'Molo' }))
    expect(live().mode).toBe('scene')
    await user.click(within(show).getByRole('button', { name: 'Battaglia' }))
    expect(live().mode).toBe('battle')
  })

  it('Enter and double click on a battle prepare it, then start it', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await user.dblClick(await card('Agguato'))
    await waitFor(() => expect(battleStore.getState().battle.combatants).toHaveLength(2))
    expect(battleStore.getState().battle.phase).toBe('preparation')

    ;(await card('Agguato')).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(battleStore.getState().battle.phase).toBe('active'))
  })

  it('puts effects on and off live, and saves them in the scene', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await user.dblClick(await card('Molo'))
    const onAir = screen.getByRole('region', { name: /^In onda/ })
    await user.click(within(onAir).getByRole('button', { name: "Effetti d'ambiente" }))
    const panel = await screen.findByRole('dialog', { name: "Effetti d'ambiente" })
    await user.click(within(panel).getByRole('button', { name: 'Pioggia' }))
    await user.click(within(panel).getByRole('button', { name: 'Nebbia' }))
    fireEvent.change(within(panel).getByRole('slider', { name: 'Nebbia' }), {
      target: { value: '30' },
    })
    await user.click(within(panel).getByRole('button', { name: 'Togli Pioggia' }))
    expect(live().effects).toEqual([{ effect: 'fx:fog', opacity: 30 }])

    await user.click(within(panel).getByRole('button', { name: 'Salva nella scena' }))
    expect(await within(panel).findByText(/^Salvato/)).toBeInTheDocument()
    expect((await library.getScene('molo'))?.effects).toEqual([{ effect: 'fx:fog', opacity: 30 }])
  })

  it('says what the players hear, mutes, and lets the blackout take the music', async () => {
    const theme = await library.addAsset({
      name: 'Tema del porto',
      blob: new Blob(['x'], { type: 'audio/ogg' }),
      role: 'music',
    })
    const molo = await library.getScene('molo')
    if (molo?.kind === 'narrative') {
      await library.saveScene({ ...molo, audio: singleTrack(theme.id) })
    }
    const user = userEvent.setup()
    renderMaster('/master/stage')

    // The preview says what the scene will sound like, before it goes on air.
    const preview = await screen.findByRole('region', { name: 'Anteprima' })
    expect(await within(preview).findByText('Tema del porto')).toBeInTheDocument()

    const onAir = screen.getByRole('region', { name: /^In onda/ })
    expect(within(onAir).getByText('Nessuna musica')).toBeInTheDocument()
    await user.click(within(preview).getByRole('button', { name: /^Manda in onda/ }))
    expect(await within(onAir).findByText('Tema del porto')).toBeInTheDocument()

    await user.click(within(onAir).getByRole('button', { name: 'Silenzia' }))
    expect(battleStore.getState().battle.presentation.audio.muted).toBe(true)

    await user.click(within(onAir).getByRole('button', { name: 'Anche la musica' }))
    expect(live().blackout).toEqual({ on: false, withAudio: true })
    await user.keyboard('b')
    expect(live().blackout).toEqual({ on: true, withAudio: true })
  })

  it('shows and hides the texts of the scene on air: switches, T and 1–9', async () => {
    const molo = await library.getScene('molo')
    if (molo?.kind === 'narrative') {
      await library.saveScene({
        ...molo,
        texts: [
          createTextOverlay('title', 'Porto di Nerea'),
          { ...createTextOverlay('date', 'Anno 1012'), autoShow: false, autoHideSeconds: 8 },
        ],
      })
    }
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const onAir = await screen.findByRole('region', { name: /^In onda/ })
    expect(within(onAir).queryByRole('group', { name: 'Testi della scena in onda' })).toBeNull()

    await card('Molo')
    await user.click(screen.getByRole('button', { name: /^Manda in onda/ }))
    const texts = await within(onAir).findByRole('group', { name: 'Testi della scena in onda' })
    const title = within(texts).getByRole('button', { name: 'Porto di Nerea' })
    const date = within(texts).getByRole('button', { name: /^Anno 1012/ })
    expect(title).toHaveAttribute('aria-pressed', 'true')
    expect(date).toHaveAttribute('aria-pressed', 'false')

    await user.click(date)
    expect(live().textVisibility).toEqual({ title: true, date: true })
    await user.keyboard('1')
    expect(live().textVisibility).toEqual({ title: false, date: true })
    // T hides every text while any is on screen, then shows them all.
    await user.keyboard('t')
    expect(live().textVisibility).toEqual({ title: false, date: false })
    expect(within(texts).getByRole('button', { name: /^Testi/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await user.keyboard('T')
    expect(live().textVisibility).toEqual({ title: true, date: true })
    // No third text: the key does nothing.
    await user.keyboard('3')
    expect(live().textVisibility).toEqual({ title: true, date: true })
  })

  it('writes a quick text and shows it to the players', async () => {
    const user = userEvent.setup()
    renderMaster('/master/stage')
    const onAir = await screen.findByRole('region', { name: /^In onda/ })
    await user.click(within(onAir).getByRole('button', { name: 'Testo rapido' }))
    const panel = screen.getByRole('dialog', { name: 'Testo rapido' })
    const show = within(panel).getByRole('button', { name: 'Mostra ai giocatori' })
    expect(show).toBeDisabled()

    const field = within(panel).getByRole('textbox', { name: 'Testo rapido' })
    await user.type(field, 'Tre giorni dopo')
    await user.click(within(panel).getByRole('button', { name: 'Grande' }))
    await user.click(show)
    expect(live().quickText).toMatchObject({
      text: 'Tre giorni dopo',
      visible: true,
      style: { sizePx: 112 },
    })
    expect(show).toHaveAttribute('aria-pressed', 'true')

    // Typing in the panel never fires the Regia's keys.
    expect(live().blackout.on).toBe(false)
    // Ctrl+Enter in the field hides it.
    await user.click(field)
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(live().quickText?.visible).toBe(false)
  })

  it('without areas, offers to create the first one', async () => {
    await Promise.all([library.db.areas.clear(), library.db.scenes.clear()])
    const user = userEvent.setup()
    renderMaster('/master/stage')
    await user.click(await screen.findByRole('button', { name: 'Crea la prima area' }))
    expect(await screen.findByRole('heading', { name: 'Prima area' })).toBeInTheDocument()
  })
})
