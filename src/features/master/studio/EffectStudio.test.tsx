import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { library } from '@/app/library/library'
import { createUnit, type EffectRef } from '@/domain'
import { newEffect } from '@/effects'

import { EffectSelect } from '../action/pickers'
import { renderMaster } from '../renderMaster.test-utils'

const saved = async () => (await library.listEffects())[0]

describe('Effect Studio', () => {
  beforeAll(() => {
    // jsdom has dialogs but not their methods.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
      this.dispatchEvent(new Event('close'))
    }
  })
  beforeEach(async () => {
    await library.db.effects.clear()
    await library.db.units.clear()
  })

  it('makes an effect: a picture from the catalogue, the impact with it, saved by itself', async () => {
    const user = userEvent.setup()
    renderMaster('/master/effects')
    await user.click(await screen.findByRole('button', { name: 'Nuovo effetto' }))
    const name = await screen.findByLabelText('Nome')
    await user.clear(name)
    await user.type(name, 'Pioggia di meteore')
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Fuoco')

    await user.click(screen.getByRole('button', { name: 'Aggiungi effetto' }))
    const browser = screen.getByRole('dialog', { name: 'Scegli un effetto' })
    await user.type(within(browser).getByLabelText('Cerca un effetto'), 'meteo')
    await user.click(within(browser).getByRole('button', { name: 'Meteora' }))
    await user.click(within(browser).getByRole('button', { name: 'Usa' }))

    const clip = screen.getByRole('button', { name: /^Meteora, da 0,52/ })
    clip.focus()
    await user.keyboard('{ArrowRight}')
    await waitFor(async () =>
      expect(await saved()).toMatchObject({ name: 'Pioggia di meteore', type: 'fire' }),
    )
    await waitFor(async () =>
      expect((await saved())?.clips.at(-1)).toMatchObject({
        source: 'px:fire/meteor',
        spot: 'target',
        startMs: 530,
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Togli dalla timeline' }))
    await waitFor(async () => expect((await saved())?.clips).toHaveLength(3))
    // The longest journey of the suite: with every file running at once it can pass 5 seconds.
  }, 15_000)

  it('duplicates and deletes, and the abilities that used it go back to no effect', async () => {
    await library.saveEffect(newEffect('fiamma', 'Fiamma'))
    const ability = {
      id: 'a',
      name: 'Fuoco',
      effect: 'custom:fiamma',
      soundAssetId: null,
      type: null,
      element: 'fire',
      iterations: null,
      kind: 'damage',
      statuses: [],
      mpCostHint: null,
      amountHint: null,
    } as const
    await library.saveUnit({
      ...createUnit({ id: 'u', kind: 'party', name: 'Lyra', maxHp: 10 }),
      abilities: [{ ...ability, statuses: [] }],
    })
    const user = userEvent.setup()
    renderMaster('/master/effects')
    const menu = await screen.findByRole('button', { name: 'Altre azioni per Fiamma' })
    await user.click(menu)
    await user.click(screen.getByRole('menuitem', { name: 'Duplica' }))
    expect(await screen.findByRole('link', { name: 'Fiamma (copia)' })).toBeInTheDocument()
    await user.click(menu)
    await user.click(screen.getByRole('menuitem', { name: 'Elimina' }))
    await user.click(screen.getByRole('button', { name: 'Conferma: elimina Fiamma' }))
    await waitFor(async () => expect(await library.listEffects()).toHaveLength(1))
    expect((await library.getUnits(['u'])).get('u')?.abilities[0]?.effect).toBeNull()
  })

  it('shows each type with its symbol', async () => {
    renderMaster('/master/effects')
    const fire = await screen.findByRole('button', { name: 'Fuoco' })
    expect(fire.querySelector('[data-symbol="fire"]')).toBeInTheDocument()
  })

  it('customises a ready effect, and offers those that suit the ability first', async () => {
    const user = userEvent.setup()
    renderMaster('/master/effects')
    await user.click(await screen.findByRole('button', { name: 'Personalizza Meteora' }))
    expect(await screen.findByLabelText('Nome')).toHaveValue('Meteora')
    expect(await saved()).toMatchObject({ name: 'Meteora', type: 'fire' })

    const onChange = vi.fn<(effect: EffectRef | null) => void>()
    render(<EffectSelect value={null} onChange={onChange} suggested="fire" />)
    const suits = await screen.findByRole('group', { name: "Adatti all'abilità" })
    // Theirs first, then the ready ones.
    await waitFor(() =>
      expect(
        within(suits)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['Meteora', 'Palla di fuoco', 'Colonna di fiamme', 'Meteora']),
    )
    await user.selectOptions(screen.getByLabelText('Effetto'), 'ready:fireball')
    expect(onChange).toHaveBeenCalledWith('ready:fireball')
  })
})
