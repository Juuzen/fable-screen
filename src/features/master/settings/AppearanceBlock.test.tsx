import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { DEFAULT_THEME } from '@/shared/theme/theme'
import { setTheme, useTheme } from '@/shared/theme/themeStore'

import { renderMaster } from '../renderMaster.test-utils'

describe('Appearance', () => {
  beforeEach(() => setTheme(DEFAULT_THEME))

  const group = async (name: string) => within(await screen.findByRole('group', { name }))

  it('changes colours and background at once', async () => {
    renderMaster('/master/settings')
    const colours = await group('Colori')
    expect(colours.getByRole('radio', { name: 'Blu cartuccia' })).toBeChecked()
    await userEvent.click(colours.getByRole('radio', { name: 'Ottone' }))
    await userEvent.click(
      (await group('Sfondo della plancia')).getByRole('radio', { name: 'Chiaro' }),
    )
    expect(useTheme.getState()).toMatchObject({ palette: 'brass', mode: 'light' })
  })

  it('changes the style, with the colours it comes with', async () => {
    renderMaster('/master/settings')
    await userEvent.click((await group('Stile')).getByRole('radio', { name: 'Steampunk' }))
    expect(useTheme.getState()).toMatchObject({ style: 'steampunk', palette: 'brass' })
    expect((await group('Colori')).getByRole('radio', { name: 'Ottone' })).toBeChecked()
  })

  it('changes the finish and leaves the rest as it is', async () => {
    renderMaster('/master/settings')
    await userEvent.click((await group('Finitura')).getByRole('radio', { name: 'Pixel' }))
    expect(useTheme.getState()).toMatchObject({
      finish: 'pixel',
      style: 'classic',
      palette: 'blue',
    })
  })

  it('works from the keyboard', async () => {
    renderMaster('/master/settings')
    const colours = await group('Colori')
    colours.getByRole('radio', { name: 'Blu cartuccia' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(colours.getByRole('radio', { name: 'Viola' })).toHaveFocus()
    expect(useTheme.getState().palette).toBe('violet')
  })
})
