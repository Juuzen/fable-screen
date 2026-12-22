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
    expect(select).toHaveValue(String(DEFAULT_SHOW_DEFAULTS.fadeSeconds))
    await userEvent.selectOptions(select, '3 s')
    await waitFor(async () => expect((await library.getShowDefaults()).fadeSeconds).toBe(3))
  })

  it('saves the default fade of the music', async () => {
    renderMaster('/master/settings')
    await userEvent.selectOptions(
      await screen.findByLabelText('Dissolvenza di musica e suoni ambientali'),
      '5 s',
    )
    await waitFor(async () => expect((await library.getShowDefaults()).musicFadeSeconds).toBe(5))
  })

  it('has no monitor choice in the browser', async () => {
    renderMaster('/master/settings')
    await screen.findByLabelText('Dissolvenza tra le scene')
    expect(screen.getByRole('region', { name: 'Scene' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Schermo giocatori' })).not.toBeInTheDocument()
  })
})
