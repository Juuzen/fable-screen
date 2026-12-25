import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { library } from '@/app/library/library'
import { FABULA_LICENSE_URL } from '@/app/platform/desktop'
import { DEFAULT_SHOW_DEFAULTS } from '@/domain'

import { renderMaster } from '../renderMaster.test-utils'

describe('Settings', () => {
  beforeEach(async () => {
    await library.saveShowDefaults(DEFAULT_SHOW_DEFAULTS)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('says who makes the app, what it requires and under which license', async () => {
    renderMaster('/master/settings')
    const block = await screen.findByRole('region', { name: 'Informazioni e licenza' })
    expect(block).toHaveTextContent('non è affiliata a Need Games né a Rooster Games')
    expect(block).toHaveTextContent('richiede il Manuale Base di Fabula Ultima')
    expect(block).toHaveTextContent('generato con l’intelligenza artificiale')
    expect(block).not.toHaveTextContent('$t(')
    const link = within(block).getByRole('link')
    expect(link).toHaveAttribute('href', FABULA_LICENSE_URL)
    expect(link).toHaveTextContent(FABULA_LICENSE_URL)
  })

  it('shows the licenses of what the app is made of, once opened', async () => {
    const fetchFile = vi.fn<(url: string) => Promise<Response>>(
      async (url) => new Response(`text of ${url}`),
    )
    vi.stubGlobal('fetch', fetchFile)
    renderMaster('/master/settings')
    const summary = await screen.findByText('Licenze di font, effetti e librerie')
    expect(fetchFile).not.toHaveBeenCalled()
    await userEvent.click(summary)
    const licenses = await screen.findByText(/licenses\/pixelfx\.txt/)
    expect(licenses).toHaveTextContent('licenses/credit-valley.txt')
    expect(licenses).toHaveTextContent('licenses/fabula-ultima-icons.txt')
    expect(licenses).toHaveTextContent('licenses/style-fonts.txt')
    expect(licenses).toHaveTextContent('licenses/libraries.md')
  })

  it('says so when the licenses cannot be read', async () => {
    // The dev server answers with the page itself for a file that only a build writes.
    const page = { headers: { 'content-type': 'text/html' } }
    vi.stubGlobal('fetch', async () => new Response('<!doctype html>', page))
    renderMaster('/master/settings')
    await userEvent.click(await screen.findByText('Licenze di font, effetti e librerie'))
    expect(await screen.findByText('Licenze non disponibili.')).toBeInTheDocument()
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
