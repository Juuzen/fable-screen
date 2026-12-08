import { useTranslation } from 'react-i18next'

import type { Combatant } from '@/domain'

import { HUD_COLUMN_WIDTH, PARTY_GAP, partySlotLayout } from './hudLayout'
import { PartySlot } from './PartySlot'

/** Right-hand party column: one slot per ally, top to bottom, always fitting the stage height. */
export function PartyPanel({ allies }: { allies: Combatant[] }) {
  const { t } = useTranslation()
  const { height, variant } = partySlotLayout(allies.length)

  return (
    <section
      aria-label={t('display.party')}
      className="jrpg-window flex h-auto! flex-col px-3! py-3!"
      style={{ width: HUD_COLUMN_WIDTH, gap: PARTY_GAP }}
    >
      {allies.map((c) => (
        <PartySlot key={c.id} combatant={c} height={height} variant={variant} />
      ))}
    </section>
  )
}
