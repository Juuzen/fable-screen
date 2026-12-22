import type { CSSProperties } from 'react'

import type { ResolvedAsset } from '@/app/assets/assetResolver'
import { isDefaultFraming, type Framing } from '@/domain'

type Props = {
  asset: ResolvedAsset
  /** How the picture sits in the screen; it covers it when left out. */
  framing?: Framing
  /** Called once the picture can be shown (image decoded, first video frame ready). */
  onReady?: () => void
  /** A video with its sound on (routed by the caller through `videoRef`); muted otherwise. */
  sound?: boolean
  videoRef?: (element: HTMLVideoElement | null) => void
}

/** `overflow: visible` shows what covering the screen would cut, once moved or made smaller. */
function framingStyle(f: Framing | undefined): CSSProperties | undefined {
  if (!f || isDefaultFraming(f)) return undefined
  const flip = `scale(${f.flipX ? -f.scale : f.scale}, ${f.flipY ? -f.scale : f.scale})`
  return {
    overflow: 'visible',
    transform: `translate(${f.x}px, ${f.y}px) rotate(${f.rotation}deg) ${flip}`,
  }
}

/**
 * A full-stage background: a still image (or animated GIF), or a looping video, silent unless
 * its scene asks for its sound.
 */
export function BackgroundMedia({ asset, framing, onReady, sound = false, videoRef }: Props) {
  const className = 'absolute inset-0 h-full w-full object-cover'
  const style = framingStyle(framing)
  if (asset.kind === 'video') {
    return (
      <video
        ref={videoRef}
        src={asset.url}
        className={className}
        style={style}
        autoPlay
        loop
        muted={!sound}
        playsInline
        aria-hidden="true"
        data-testid="background-video"
        onLoadedData={onReady}
        onError={onReady}
      />
    )
  }
  return (
    <img
      src={asset.url}
      alt=""
      className={className}
      style={style}
      onLoad={onReady}
      onError={onReady}
    />
  )
}
