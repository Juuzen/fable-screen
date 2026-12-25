import { useTranslation } from 'react-i18next'

import type { Combatant } from '@/domain'

import { useCondition } from '../choreography/choreoStore'

type Props = { combatant: Pick<Combatant, 'id' | 'hp' | 'maxHp'>; size?: 'md' | 'sm' }

/** "KO" or "Crisi" tag for a combatant, or nothing when healthy. Always textual. */
export function StateTag({ combatant, size = 'md' }: Props) {
  const { t } = useTranslation()
  const sizing = size === 'md' ? 'px-2 py-0.5 text-sm' : 'px-1.5 py-px text-xs'

  const condition = useCondition(combatant)

  if (condition === 'ko') {
    return (
      <span
        className={`shrink-0 rounded-sm bg-ko-tag font-bold tracking-widest text-on-signal uppercase ${sizing}`}
      >
        {t('display.ko')}
      </span>
    )
  }
  if (condition === 'crisis') {
    return (
      <span
        className={`shrink-0 animate-pulse rounded-sm bg-crisis-tag font-bold tracking-widest text-on-crisis uppercase ${sizing}`}
      >
        {t('display.crisis')}
      </span>
    )
  }
  return null
}
