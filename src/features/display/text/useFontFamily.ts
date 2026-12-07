import { useEffect } from 'react'

import { fontAssetId, type FontId } from '@/domain'
import { useAssetLoad } from '@/infra/assets/assetResolver'
import { fontRegistry } from '@/infra/assets/fontRegistry'

import { assetFontFamily, builtinFont } from './fonts'

export type ResolvedFont = { family: string; weight: number }

/**
 * The CSS family and weight for a text's font. An uploaded font is registered in this window
 * the first time it is needed; until then (and if the file is gone) the default font stands in.
 */
export function useFontFamily(fontId: FontId): ResolvedFont {
  const assetId = fontAssetId(fontId)
  const asset = useAssetLoad(assetId)
  const usable = assetId !== null && asset?.kind === 'font' ? asset : null

  useEffect(() => {
    if (assetId !== null && usable) void fontRegistry.register(assetFontFamily(assetId), usable.url)
  }, [assetId, usable])

  const fallback = builtinFont(fontId)
  if (assetId === null) return { family: fallback.family, weight: fallback.weight }
  return usable
    ? { family: `"${assetFontFamily(assetId)}", ${fallback.family}`, weight: 400 }
    : { family: fallback.family, weight: fallback.weight }
}
