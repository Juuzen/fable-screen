import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssets } from '@/app/library/assetHooks'
import { parseSource, type Clip, type ClipSource } from '@/effects'
import type { resources } from '@/shared/i18n'

type PixelTexts = (typeof resources)['it']['common']['pixelEffects']
type PixelName = keyof PixelTexts['names']
export type PixelCategory = keyof PixelTexts['categories']

/** The name of a picture of the effects catalogue, whatever draws it. */
export function useSourceName(): (source: ClipSource) => string {
  const { t } = useTranslation()
  const videos = useAssets('effect')
  return useCallback(
    (source) => {
      const { kind, name } = parseSource(source)
      if (kind === 'px') return t(`pixelEffects.names.${name as PixelName}`)
      if (kind === 'svg') return t(`effects.${name as 'fire'}`)
      if (kind === 'field') return t(`studio.field.${name as 'flash'}`)
      return videos?.find((v) => v.id === name)?.name ?? t('studio.clip.missingVideo')
    },
    [t, videos],
  )
}

export function useClipName(): (clip: Clip) => string {
  const { t } = useTranslation()
  const nameOf = useSourceName()
  const sounds = useAssets('sfx')
  return useCallback(
    (clip) => {
      if (clip.kind === 'motion') return t(`studio.moves.${clip.move}`)
      if (clip.kind === 'visual') return nameOf(clip.source)
      return sounds?.find((s) => s.id === clip.assetId)?.name ?? t('studio.clip.missingSound')
    },
    [t, nameOf, sounds],
  )
}
