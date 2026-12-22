/**
 * Data written before phase 20, brought to the current shape. Shared by everything that reads
 * old data: the library database, the state kept by the Master, the .fable files. The input is
 * unvalidated; the result still goes through its schema.
 */
type Raw = Record<string, unknown>

const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null

/** Three fades become one: the crossfade, the one heard most, else whichever was set. */
function upgradeAudio(audio: unknown): unknown {
  if (!isRaw(audio) || 'fadeSeconds' in audio) return audio
  const { fadeInSeconds, fadeOutSeconds, crossfadeSeconds, ...rest } = audio
  return { ...rest, fadeSeconds: crossfadeSeconds ?? fadeInSeconds ?? fadeOutSeconds ?? null }
}

/** A scene of the library, or the snapshot of the one on air: they changed the same way. */
export function upgradeScene(scene: unknown): unknown {
  if (!isRaw(scene)) return scene
  const { transitionSeconds, ...rest } = scene
  const next: Raw = { ...rest, fadeSeconds: rest.fadeSeconds ?? transitionSeconds ?? null }
  if ('audio' in next) next.audio = upgradeAudio(next.audio)
  return next
}

export function upgradeShowDefaults(value: unknown): unknown {
  if (!isRaw(value) || 'musicFadeSeconds' in value) return value
  return {
    ...(value.transitionSeconds !== undefined && { fadeSeconds: value.transitionSeconds }),
    ...(value.crossfadeSeconds !== undefined && { musicFadeSeconds: value.crossfadeSeconds }),
  }
}
