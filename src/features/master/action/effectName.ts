import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { useCustomEffects } from '@/app/library/assetHooks'
import {
  customEffectId,
  isBuiltinEffect,
  readyEffectId,
  type ActionKind,
  type EffectRef,
  type Element,
} from '@/domain'
import { readyEffect, type EffectType, type ReadyEffectId } from '@/effects'

/** Display name of any effect: built-in ones are translated, custom ones have the GM's name. */
export function useEffectName(): (effect: EffectRef | null) => string {
  const { t } = useTranslation()
  const customEffects = useCustomEffects()
  return useCallback(
    (effect) => {
      if (!effect) return t('effects.none')
      if (isBuiltinEffect(effect)) return t(`effects.${effect}`)
      const ready = readyEffect(readyEffectId(effect) ?? '')
      if (ready) return t(`readyEffects.${ready.id as ReadyEffectId}`)
      const id = customEffectId(effect)
      return customEffects?.find((e) => e.id === id)?.name ?? t('effects.missing')
    },
    [t, customEffects],
  )
}

/** The kind of effect for an ability: healing if it heals, else its element. */
export function effectTypeOf({
  kind,
  element,
}: {
  kind: ActionKind | null
  element: Element | null
}): EffectType | null {
  return kind === 'heal' || kind === 'mpRestore' ? 'heal' : element
}
