import type { ReactNode } from 'react'

import { useAssetUrl } from './assetResolver'

/** Gives a video of the library its address; draws nothing while it is not ready, or gone. */
export function LibraryVideo({
  assetId,
  children,
}: {
  assetId: string
  children: (url: string) => ReactNode
}) {
  const url = useAssetUrl(assetId)
  return url && children(url)
}
