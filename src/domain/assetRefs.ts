import type { Area } from './area'
import type { AssetId, CustomEffect, SoundSettings } from './asset'
import { isBattleScene, type Scene } from './scene'
import { DEFAULT_FONT_ID, fontAssetId, fontAssetRef } from './text'
import type { Unit } from './unit'

/**
 * Every place that refers to a library file, one function per entity. Counting uses, deleting
 * a file, exporting and importing all go through these: a new reference is added here once.
 *
 * `map` says what each file id becomes: itself, another id, or null to drop the reference.
 * When nothing changes the same object comes back, so callers can skip the write.
 */
export type MapAsset = (id: AssetId) => AssetId | null

function tracked(map: MapAsset) {
  let changed = false
  return {
    ref(id: AssetId | null | undefined): AssetId | null {
      if (id == null) return null
      const next = map(id)
      if (next !== id) changed = true
      return next
    },
    result: <T>(before: T, after: T): T => (changed ? after : before),
  }
}

export function mapAreaAssets(area: Area, map: MapAsset): Area {
  const { ref, result } = tracked(map)
  return result(area, { ...area, coverAssetId: ref(area.coverAssetId) })
}

export function mapSceneAssets(scene: Scene, map: MapAsset): Scene {
  const { ref, result } = tracked(map)
  if (isBattleScene(scene)) {
    return result<Scene>(scene, {
      ...scene,
      backgroundAssetId: ref(scene.backgroundAssetId),
      musicAssetId: ref(scene.musicAssetId),
    })
  }
  const pictureId = ref(scene.media?.assetId)
  return result<Scene>(scene, {
    ...scene,
    media: scene.media && pictureId ? { ...scene.media, assetId: pictureId } : null,
    audio: { ...scene.audio, assetId: ref(scene.audio.assetId) },
    texts: scene.texts.map((text) => {
      const uploaded = fontAssetId(text.style.fontId)
      if (uploaded === null) return text
      const font = ref(uploaded)
      // A text whose font is gone keeps its words, in the default font.
      const fontId = font ? fontAssetRef(font) : DEFAULT_FONT_ID
      return { ...text, style: { ...text.style, fontId } }
    }),
  })
}

export function mapUnitAssets(unit: Unit, map: MapAsset): Unit {
  const { ref, result } = tracked(map)
  return result(unit, {
    ...unit,
    spriteAssetId: ref(unit.spriteAssetId),
    portraitAssetId: ref(unit.portraitAssetId),
    abilities: unit.abilities.map((a) => ({ ...a, soundAssetId: ref(a.soundAssetId) })),
  })
}

/** null when the video itself is dropped: a custom effect is nothing without it. */
export function mapEffectAssets(effect: CustomEffect, map: MapAsset): CustomEffect | null {
  const { ref, result } = tracked(map)
  const videoAssetId = ref(effect.videoAssetId)
  if (videoAssetId === null) return null
  return result(effect, { ...effect, videoAssetId, soundAssetId: ref(effect.soundAssetId) })
}

export function mapSoundAssets(sounds: SoundSettings, map: MapAsset): SoundSettings {
  const { ref, result } = tracked(map)
  const slots = <K extends string>(all: Record<K, AssetId | null>) =>
    Object.fromEntries(
      Object.entries<AssetId | null>(all).map(([slot, id]) => [slot, ref(id)]),
    ) as Record<K, AssetId | null>
  const { victory, defeat } = sounds.outcomes
  return result(sounds, {
    system: slots(sounds.system),
    effects: slots(sounds.effects),
    outcomes: {
      victory: { ...victory, assetId: ref(victory.assetId) },
      defeat: { ...defeat, assetId: ref(defeat.assetId) },
    },
  })
}

/** The files an entity refers to, one entry per reference: `assetsIn(mapSceneAssets, scene)`. */
export function assetsIn<T>(mapAssets: (entity: T, map: MapAsset) => unknown, entity: T) {
  const ids: AssetId[] = []
  mapAssets(entity, (id) => {
    ids.push(id)
    return id
  })
  return ids
}
