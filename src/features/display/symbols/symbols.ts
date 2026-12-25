import { Droplet, Heart, HeartPlus, type LucideIcon } from 'lucide-react'

import type { AbilityType, ActionKind, Element } from '@/domain'

/** What the game names and the app draws with a symbol. Statuses have badges: see statusVisuals. */
export type SymbolId = Element | AbilityType | 'heal' | 'hp' | 'mp'

/** `draw` is a letter of the Fabula Ultima icon font, or an icon where that font has none. */
type Mark = { draw: string | LucideIcon; colour: string }

type GameSymbolStyle = {
  marks: readonly Mark[]
  /** Colour of the name beside the symbol; none = the colour of the text around it. */
  nameColour?: string
}

const coloured = (draw: Mark['draw'], colour: string): GameSymbolStyle => ({
  marks: [{ draw, colour }],
  nameColour: colour,
})
const plain = (draw: Mark['draw'], colour = ''): GameSymbolStyle => ({ marks: [{ draw, colour }] })

/**
 * Element and ability symbols follow the statblock of the Fabula Ultima style guide. HP and MP
 * leave their name uncoloured: a red "PV" would read as a warning.
 */
export const SYMBOLS: Record<SymbolId, GameSymbolStyle> = {
  fire: coloured('f', 'text-element-fire'),
  ice: coloured('i', 'text-element-ice'),
  earth: coloured('e', 'text-element-earth'),
  air: coloured('a', 'text-element-air'),
  poison: coloured('t', 'text-element-poison'),
  bolt: coloured('b', 'text-element-bolt'),
  light: coloured('l', 'text-element-light'),
  dark: coloured('d', 'text-element-dark'),
  physical: coloured('p', 'text-element-physical'),
  nonElemental: coloured('w', 'text-element-none'),
  heal: coloured(HeartPlus, 'text-symbol-heal'),
  melee: plain('m'),
  ranged: plain('r'),
  spell: plain('c'),
  offensiveSpell: {
    marks: [
      { draw: 'c', colour: '' },
      { draw: 'o', colour: 'text-symbol-offense' },
    ],
  },
  other: plain('s'),
  hp: plain(Heart, 'text-symbol-hp'),
  mp: plain(Droplet, 'text-symbol-mp'),
}

/** What each kind of change is about: its symbol. */
export const KIND_SYMBOLS: Record<ActionKind, SymbolId> = {
  damage: 'hp',
  heal: 'heal',
  mpDamage: 'mp',
  mpRestore: 'mp',
}
