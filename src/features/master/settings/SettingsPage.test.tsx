import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { library } from '@/app/library/library'
import { DEFAULT_SHOW_DEFAULTS } from '@/domain'

import { renderMaster } from '../renderMaster.test-utils'

describe('Settings', () => {
  beforeEach(async () => {
    await library.saveShowDefaults(DEFAULT_SHOW_DEFAULTS)
  })

  it('saves the default crossfade of the scenes', async () => {
    renderMaster('/master/settings')
    const select = await screen.findByLabelText('Dissolvenza tra le scene')
    expect(select).toHaveValue(String(DEFAULT_SHOW_DEFAULTS.transitionSeconds))
    await userEvent.selectOptions(select, '3 s')
    await waitFor(async () => expect((await library.getShowDefaults()).transitionSeconds).toBe(3))
  })

  it('saves the default fades of the music', async () => {
    const user = userEvent.setup()
    renderMaster('/master/settings')
    await user.selectOptions(await screen.findByLabelText('Entrata della musica'), '5 s')
    await user.selectOptions(screen.getByLabelText('Uscita della musica'), 'Nessuna')
    await user.selectOptions(screen.getByLabelText('Incrocio tra due tracce'), '10 s')
    await waitFor(async () =>
      expect(await library.getShowDefaults()).toMatchObject({
        fadeInSeconds: 5,
        fadeOutSeconds: 0,
        crossfadeSeconds: 10,
      }),
    )
  })

  it('has no monitor choice in the browser', async () => {
    renderMaster('/master/settings')
    await screen.findByLabelText('Dissolvenza tra le scene')
    expect(screen.getByRole('region', { name: 'Scene' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Schermo giocatori' })).not.toBeInTheDocument()
  })
})
