import { useEffect } from 'react'

import type { LiveScene } from '@/domain'
import { useAssetLoad } from '@/infra/assets/assetResolver'

import { useVideoSound } from '../audio/videoSound'
import { BackgroundMedia } from '../scene/BackgroundMedia'

type Props = {
  scene: LiveScene
  /** Called once the scene can be shown: its picture loaded, or it has none. */
  onReady?: () => void
}

/**
 * A narrative scene on the player screen: its picture (image, animated GIF or looping video)
 * over the whole stage. A scene without a picture, or whose file is gone, is black.
 */
export function NarrativeScene({ scene, onReady }: Props) {
  const asset = useAssetLoad(scene.media?.assetId ?? null)
  const picture = asset && (asset.kind === 'image' || asset.kind === 'video') ? asset : null
  // Nothing to wait for: no picture, a missing file, or one that is not a picture.
  const nothingToLoad = asset !== undefined && picture === null
  // A video may bring its own sound, on the player screen only.
  const withSound = picture?.kind === 'video' && (scene.media?.videoAudio ?? false)
  const videoSound = useVideoSound(
    withSound ? { fadeIn: scene.audio.fadeInSeconds, fadeOut: scene.audio.fadeOutSeconds } : null,
  )

  useEffect(() => {
    if (nothingToLoad) onReady?.()
  }, [nothingToLoad, onReady])

  return (
    <div
      className="absolute inset-0 bg-black"
      data-testid="narrative-scene"
      data-scene-id={scene.sceneId}
    >
      {picture && (
        <BackgroundMedia
          key={picture.url}
          asset={picture}
          onReady={onReady}
          sound={videoSound.on}
          videoRef={videoSound.ref}
        />
      )}
    </div>
  )
}
