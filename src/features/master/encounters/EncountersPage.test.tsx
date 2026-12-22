import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { library } from '@/app/library/library'
import { battleStore } from '@/app/store'
import { createEmptyBattle, createEncounter } from '@/domain'

import { renderMaster } from '../renderMaster.test-utils'

describe('Encounters', () => {
  beforeEach(async () => {
    battleStore.setState({ battle: createEmptyBattle(), lastError: null })
    await Promise.all([library.db.areas.clear(), library.db.scenes.clear()])
  })

  it('lists every encounter with its area, or none', async () => {
    const porto = await library.createArea('Porto')
    await library.addScene(createEncounter('a', 'Agguato'), porto.id)
    await library.addScene(createEncounter('z', 'Zuffa'), null)
    renderMaster('/master/encounters')
    const region = await screen.findByRole('region', { name: 'Incontri' })
    const [first, second] = await within(region).findAllByRole('listitem')
    expect(first).toHaveTextContent('Agguato')
    await waitFor(() => expect(first).toHaveTextContent('Porto'))
    expect(second).toHaveTextContent(/Zuffa.*Senza area/)
  })

  it('creates one in no area, and coming back from its editor lands here', async () => {
    const user = userEvent.setup()
    const router = renderMaster('/master/encounters')
    await user.click(await screen.findByRole('button', { name: 'Nuovo incontro' }))
    expect(await screen.findByLabelText("Nome dell'incontro")).toHaveFocus()
    expect(await library.listEncounters()).toMatchObject([{ areaId: null }])
    await user.click(screen.getByRole('link', { name: 'Torna agli incontri' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/encounters'))
  })
})
