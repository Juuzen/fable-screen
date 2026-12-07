import {
  customEffectId,
  customEffectRef,
  DEFAULT_FONT_ID,
  enemyLayoutKey,
  fontAssetId,
  fontAssetRef,
  isBattleScene,
  partyLayoutKey,
  type Area,
  type CustomEffect,
  type Scene,
  type SceneLayout,
  type SoundSettings,
  type Unit,
} from '@/domain'

// ── What uses what ───────────────────────────────────────────────────────────

const present = (ids: readonly (string | null | undefined)[]): string[] =>
  ids.filter((id): id is string => typeof id === 'string')

/** The files a scene shows or plays: picture, music, fonts of its texts. */
export function sceneAssets(scene: Scene): string[] {
  if (isBattleScene(scene)) return present([scene.backgroundAssetId, scene.musicAssetId])
  return present([
    scene.media?.assetId,
    scene.audio.assetId,
    ...scene.texts.map((t) => fontAssetId(t.style.fontId)),
  ])
}

/** The sheets a battle scene puts on the field. */
export function sceneUnits(scene: Scene): string[] {
  if (!isBattleScene(scene)) return []
  return [...scene.partyUnitIds, ...scene.enemies.map((e) => e.unitId)]
}

export function unitAssets(unit: Unit): string[] {
  return present([
    unit.spriteAssetId,
    unit.portraitAssetId,
    ...unit.abilities.map((a) => a.soundAssetId),
  ])
}

/** The custom effects a sheet's abilities use. */
export function unitEffects(unit: Unit): string[] {
  return present(unit.abilities.map((a) => customEffectId(a.effect)))
}

export function effectAssets(effect: CustomEffect): string[] {
  return present([effect.videoAssetId, effect.soundAssetId])
}

export function soundAssets(sounds: SoundSettings): string[] {
  return present([
    ...Object.values(sounds.system),
    ...Object.values(sounds.effects),
    sounds.outcomes.victory.assetId,
    sounds.outcomes.defeat.assetId,
  ])
}

// ── New ids ──────────────────────────────────────────────────────────────────

/**
 * Where each id of an imported file lands in this library. An id missing from its map points
 * to something the file did not bring: the reference is dropped.
 */
export type IdMaps = {
  areas: ReadonlyMap<string, string>
  scenes: ReadonlyMap<string, string>
  units: ReadonlyMap<string, string>
  effects: ReadonlyMap<string, string>
  assets: ReadonlyMap<string, string>
}

const lookup = (map: ReadonlyMap<string, string>, id: string | null | undefined) =>
  id == null ? null : (map.get(id) ?? null)

export function remapUnit(unit: Unit, id: string, ids: IdMaps): Unit {
  return {
    ...unit,
    id,
    spriteAssetId: lookup(ids.assets, unit.spriteAssetId),
    portraitAssetId: lookup(ids.assets, unit.portraitAssetId),
    abilities: unit.abilities.map((ability) => {
      const custom = customEffectId(ability.effect)
      const effectId = custom === null ? null : lookup(ids.effects, custom)
      return {
        ...ability,
        effect: custom === null ? ability.effect : effectId ? customEffectRef(effectId) : null,
        soundAssetId: lookup(ids.assets, ability.soundAssetId),
      }
    }),
  }
}

/** null when the effect's video did not come with it: an effect is nothing without it. */
export function remapEffect(effect: CustomEffect, id: string, ids: IdMaps): CustomEffect | null {
  const videoAssetId = lookup(ids.assets, effect.videoAssetId)
  if (videoAssetId === null) return null
  return { ...effect, id, videoAssetId, soundAssetId: lookup(ids.assets, effect.soundAssetId) }
}

export function remapArea(area: Area, id: string, order: number, ids: IdMaps): Area {
  return { ...area, id, order, coverAssetId: lookup(ids.assets, area.coverAssetId) }
}

/** A layout key names a sheet (`party:<unitId>`, `enemy:<unitId>:<copy>`): it follows it. */
function remapLayout(layout: SceneLayout, ids: IdMaps): SceneLayout {
  const next: SceneLayout = {}
  for (const [key, sprite] of Object.entries(layout)) {
    const enemy = /^enemy:(.+):(\d+)$/.exec(key)
    const party = /^party:(.+)$/.exec(key)
    if (enemy?.[1] && enemy[2]) {
      const unitId = lookup(ids.units, enemy[1])
      if (unitId) next[enemyLayoutKey(unitId, Number(enemy[2]))] = sprite
    } else if (party?.[1]) {
      const unitId = lookup(ids.units, party[1])
      if (unitId) next[partyLayoutKey(unitId)] = sprite
    }
  }
  return next
}

/** null when the scene's area did not come with it. */
export function remapScene(scene: Scene, id: string, ids: IdMaps): Scene | null {
  const areaId = lookup(ids.areas, scene.areaId)
  if (areaId === null) return null
  if (isBattleScene(scene)) {
    const partyUnitIds = scene.partyUnitIds.flatMap((u) => lookup(ids.units, u) ?? [])
    return {
      ...scene,
      id,
      areaId,
      partyUnitIds: [...new Set(partyUnitIds)],
      enemies: scene.enemies.flatMap((e) => {
        const unitId = lookup(ids.units, e.unitId)
        return unitId ? [{ ...e, unitId }] : []
      }),
      layout: remapLayout(scene.layout, ids),
      backgroundAssetId: lookup(ids.assets, scene.backgroundAssetId),
      musicAssetId: lookup(ids.assets, scene.musicAssetId),
    }
  }
  const mediaId = lookup(ids.assets, scene.media?.assetId)
  return {
    ...scene,
    id,
    areaId,
    media: scene.media && mediaId ? { ...scene.media, assetId: mediaId } : null,
    audio: { ...scene.audio, assetId: lookup(ids.assets, scene.audio.assetId) },
    texts: scene.texts.map((text) => {
      const fontId = fontAssetId(text.style.fontId)
      if (fontId === null) return text
      const mapped = lookup(ids.assets, fontId)
      return {
        ...text,
        style: { ...text.style, fontId: mapped ? fontAssetRef(mapped) : DEFAULT_FONT_ID },
      }
    }),
  }
}

export function remapSounds(sounds: SoundSettings, ids: IdMaps): SoundSettings {
  const each = <K extends string>(slots: Record<K, string | null>) =>
    Object.fromEntries(
      Object.entries(slots).map(([k, v]) => [k, lookup(ids.assets, v as string | null)]),
    ) as Record<K, string | null>
  return {
    system: each(sounds.system),
    effects: each(sounds.effects),
    outcomes: {
      victory: {
        ...sounds.outcomes.victory,
        assetId: lookup(ids.assets, sounds.outcomes.victory.assetId),
      },
      defeat: {
        ...sounds.outcomes.defeat,
        assetId: lookup(ids.assets, sounds.outcomes.defeat.assetId),
      },
    },
  }
}
