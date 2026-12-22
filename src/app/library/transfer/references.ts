import {
  customEffectId,
  customEffectRef,
  enemyLayoutKey,
  isBattleScene,
  mapSceneAssets,
  mapUnitAssets,
  partyLayoutKey,
  type MapAsset,
  type Scene,
  type SceneLayout,
  type Unit,
} from '@/domain'

// ── What uses what ───────────────────────────────────────────────────────────

/** The sheets a battle scene puts on the field. */
export function sceneUnits(scene: Scene): string[] {
  if (!isBattleScene(scene)) return []
  return [...scene.partyUnitIds, ...scene.enemies.map((e) => e.unitId)]
}

/** The custom effects a sheet's abilities use. */
export function unitEffects(unit: Unit): string[] {
  return unit.abilities.flatMap((a) => customEffectId(a.effect) ?? [])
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

/** What an imported file id becomes here (see the asset references in the domain). */
export const assetIn =
  (ids: IdMaps): MapAsset =>
  (id) =>
    lookup(ids.assets, id)

export function remapUnit(unit: Unit, id: string, ids: IdMaps): Unit {
  const mapped = mapUnitAssets(unit, assetIn(ids))
  return {
    ...mapped,
    id,
    abilities: mapped.abilities.map((ability) => {
      const custom = customEffectId(ability.effect)
      if (custom === null) return ability
      const effectId = lookup(ids.effects, custom)
      return { ...ability, effect: effectId ? customEffectRef(effectId) : null }
    }),
  }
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
  const mapped = { ...mapSceneAssets(scene, assetIn(ids)), id, areaId }
  if (!isBattleScene(mapped)) return mapped
  const partyUnitIds = mapped.partyUnitIds.flatMap((u) => lookup(ids.units, u) ?? [])
  return {
    ...mapped,
    partyUnitIds: [...new Set(partyUnitIds)],
    enemies: mapped.enemies.flatMap((e) => {
      const unitId = lookup(ids.units, e.unitId)
      return unitId ? [{ ...e, unitId }] : []
    }),
    layout: remapLayout(mapped.layout, ids),
  }
}
