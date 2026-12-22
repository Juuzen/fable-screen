import type { Area } from './area'
import type { AssetId, CustomEffect, SoundSettings } from './asset'
import { ambientAssetId, ambientAssetRef, type SceneEffect } from './ambience'
import type { IntroLink, MusicLink, SceneAudio } from './audio'
import { isEncounter, type Scene } from './scene'
import type { ShowDefaults } from './showDefaults'
import { DEFAULT_FONT_ID, fontAssetId, fontAssetRef, type FontId } from './text'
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
    intro(intro: IntroLink | null): IntroLink | null {
      const assetId = this.ref(intro?.assetId)
      return intro && assetId ? { ...intro, assetId } : null
    },
    /** An effect whose video is dropped goes with it. */
    effects(effects: readonly SceneEffect[]): SceneEffect[] {
      return effects.flatMap((e) => {
        const used = ambientAssetId(e.effect)
        if (used === null) return [e]
        const next = this.ref(used)
        return next ? [{ ...e, effect: ambientAssetRef(next) }] : []
      })
    },
    /** Links to a dropped file go with it. */
    audio(audio: SceneAudio): SceneAudio {
      const links = <L extends MusicLink>(all: readonly L[]) =>
        all.flatMap((link) => {
          const assetId = this.ref(link.assetId)
          return assetId ? [{ ...link, assetId }] : []
        })
      const music = links(audio.music)
      const kept = music.some((m) => m.id === audio.defaultMusicId)
      return {
        music,
        defaultMusicId: kept ? audio.defaultMusicId : null,
        ambient: links(audio.ambient),
      }
    },
    /** null when the font was an uploaded one and is dropped. */
    font(id: FontId): FontId | null {
      const uploaded = fontAssetId(id)
      if (uploaded === null) return id
      const next = this.ref(uploaded)
      return next && fontAssetRef(next)
    },
    result: <T>(before: T, after: T): T => (changed ? after : before),
  }
}

export function mapAreaAssets(area: Area, map: MapAsset): Area {
  const { ref, result } = tracked(map)
  return result(area, { ...area, coverAssetId: ref(area.coverAssetId) })
}

export function mapSceneAssets(scene: Scene, map: MapAsset): Scene {
  const refs = tracked(map)
  const { ref, result } = refs
  if (isEncounter(scene)) {
    return result<Scene>(scene, {
      ...scene,
      backgroundAssetId: ref(scene.backgroundAssetId),
      audio: refs.audio(scene.audio),
      intro: refs.intro(scene.intro),
      effects: refs.effects(scene.effects),
    })
  }
  const pictureId = ref(scene.media?.assetId)
  return result<Scene>(scene, {
    ...scene,
    media: scene.media && pictureId ? { ...scene.media, assetId: pictureId } : null,
    audio: refs.audio(scene.audio),
    effects: refs.effects(scene.effects),
    heading: {
      ...scene.heading,
      fontId: scene.heading.fontId && refs.font(scene.heading.fontId),
    },
    texts: scene.texts.map((text) => ({
      ...text,
      // A text whose font is gone keeps its words, in the default font.
      style: { ...text.style, fontId: refs.font(text.style.fontId) ?? DEFAULT_FONT_ID },
    })),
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

export function mapShowDefaultsAssets(defaults: ShowDefaults, map: MapAsset): ShowDefaults {
  const refs = tracked(map)
  const fontId = refs.font(defaults.heading.fontId) ?? DEFAULT_FONT_ID
  return refs.result(defaults, { ...defaults, heading: { ...defaults.heading, fontId } })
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
