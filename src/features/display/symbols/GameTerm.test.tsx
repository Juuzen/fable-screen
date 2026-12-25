import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ABILITY_TYPES, ELEMENTS } from '@/domain'

import { GameTerm } from './GameTerm'
import { SYMBOLS, type SymbolId } from './symbols'

describe('GameTerm', () => {
  it('draws a symbol for every element and kind of ability', () => {
    for (const id of [...ELEMENTS, 'heal', ...ABILITY_TYPES, 'hp', 'mp'] satisfies SymbolId[]) {
      const { container, unmount } = render(<GameTerm id={id}>Nome</GameTerm>)
      expect(container.querySelector(`[data-symbol="${id}"]`)).not.toBeEmptyDOMElement()
      unmount()
    }
  })

  it('no two terms share a symbol', () => {
    const looks = Object.values(SYMBOLS).map(({ marks }) => marks.map((m) => m.draw))
    expect(new Set(looks.map((l) => (l.length > 1 ? l.join() : l[0]))).size).toBe(looks.length)
  })

  it('is read as its name alone: the letters that draw the symbols stay out of the text', () => {
    render(
      <button>
        <GameTerm id="offensiveSpell">Incantesimo offensivo</GameTerm>
      </button>,
    )
    const button = screen.getByRole('button', { name: 'Incantesimo offensivo' })
    expect(button.textContent).toBe('Incantesimo offensivo')
  })
})
