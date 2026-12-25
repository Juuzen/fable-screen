import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { library } from '@/app/library/library'
import { BUILTIN_FONTS } from '@/features/display'

import { renderMaster } from '../renderMaster.test-utils'

describe('Font page', () => {
  beforeEach(async () => {
    await library.db.assets.clear()
  })

  it('shows the included fonts and takes the GM’s own', async () => {
    const user = userEvent.setup()
    renderMaster('/master/fonts')
    expect(await screen.findByRole('heading', { name: 'Font', level: 2 })).toBeInTheDocument()

    const included = screen.getByRole('region', { name: 'Inclusi' })
    expect(within(included).getAllByRole('listitem')).toHaveLength(BUILTIN_FONTS.length)
    const sample = within(
      within(included).getByRole('listitem', { name: 'MedievalSharp' }),
    ).getByText('Il porto di Lunaria')
    expect(sample.style.fontFamily).toContain('MedievalSharp')
    for (const name of ['Credit Valley', 'Antonio', 'PT Sans Narrow']) {
      expect(within(included).getByRole('listitem', { name })).toBeInTheDocument()
    }

    const file = new File(['font'], 'Pergamena.ttf', { type: '' })
    await user.upload(screen.getByLabelText('I tuoi font: Carica'), file)
    const mine = screen.getByRole('region', { name: 'I tuoi font' })
    expect(await within(mine).findByRole('listitem', { name: 'Pergamena' })).toBeInTheDocument()
    await waitFor(async () => expect(await library.listAssets('font')).toHaveLength(1))
  })
})
