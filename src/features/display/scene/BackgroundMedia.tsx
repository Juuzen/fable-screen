import type { ResolvedAsset } from '@/infra/assets/assetResolver'

type Props = {
  asset: ResolvedAsset
  /** Called once the picture can be shown (image decoded, first video frame ready). */
  onReady?: () => void
}

/** A full-stage background: a still image (or animated GIF), or a silent looping video. */
export function BackgroundMedia({ asset, onReady }: Props) {
  const className = 'absolute inset-0 h-full w-full object-cover'
  if (asset.kind === 'video') {
    return (
      <video
        src={asset.url}
        className={className}
        autoPlay
        loop
        muted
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
