import type { ResolvedAsset } from '@/infra/assets/assetResolver'

type Props = {
  asset: ResolvedAsset
  /** Called once the picture can be shown (image decoded, first video frame ready). */
  onReady?: () => void
  /** A video with its sound on (routed by the caller through `videoRef`); muted otherwise. */
  sound?: boolean
  videoRef?: (element: HTMLVideoElement | null) => void
}

/**
 * A full-stage background: a still image (or animated GIF), or a looping video, silent unless
 * its scene asks for its sound.
 */
export function BackgroundMedia({ asset, onReady, sound = false, videoRef }: Props) {
  const className = 'absolute inset-0 h-full w-full object-cover'
  if (asset.kind === 'video') {
    return (
      <video
        ref={videoRef}
        src={asset.url}
        className={className}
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
  return <img src={asset.url} alt="" className={className} onLoad={onReady} onError={onReady} />
}
