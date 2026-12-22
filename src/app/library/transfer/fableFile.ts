import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { z } from 'zod'

import {
  AreaSchema,
  AssetMetaSchema,
  SceneSchema,
  ShowDefaultsSchema,
  SoundSettingsSchema,
  UnitSchema,
  upgradeScene,
  upgradeSceneAudio,
  upgradeShowDefaults,
} from '@/domain'
import { StudioEffectSchema, upgradeVideoEffect } from '@/effects'

/** Extension of the files the app exports: a zip with a manifest and the files. */
export const FABLE_EXTENSION = '.fable'
export const FABLE_FORMAT = 'fable-screen'
/** Bumped when the manifest changes in a way older apps cannot read. */
export const FABLE_VERSION = 4

const MANIFEST = 'manifest.json'
const ASSET_DIR = 'assets/'

/**
 * What a .fable file holds. `areas`: some areas with their scenes and what those use (sheets,
 * effects, files). `effects`: some effects with their files. `backup`: the whole library, with its sound settings and timings.
 */
export const FableManifestSchema = z.object({
  format: z.literal(FABLE_FORMAT),
  version: z.literal(FABLE_VERSION),
  scope: z.enum(['areas', 'effects', 'backup']),
  exportedAt: z.number(),
  areas: z.array(AreaSchema),
  scenes: z.array(SceneSchema),
  units: z.array(UnitSchema),
  effects: z.array(StudioEffectSchema),
  assets: z.array(AssetMetaSchema),
  settings: z.object({ sounds: SoundSettingsSchema, show: ShowDefaultsSchema }).nullable(),
})
export type FableManifest = z.infer<typeof FableManifestSchema>

/**
 * Why a file cannot be imported. notFable: not a zip, or a zip without a manifest. newer: made
 * by a newer version of the app. invalid: the manifest does not hold together. missingFile: a
 * file the manifest lists is not in the zip.
 */
export type FableProblem = 'notFable' | 'newer' | 'invalid' | 'missingFile'

export class FableFileError extends Error {
  readonly problem: FableProblem
  constructor(problem: FableProblem, detail?: unknown) {
    super(`Cannot read .fable file: ${problem}`, { cause: detail })
    this.problem = problem
  }
}

/** The bytes of a .fable file. Pictures and sounds are stored as they are (already compressed). */
export function packFable(
  manifest: FableManifest,
  files: ReadonlyMap<string, Uint8Array>,
): Uint8Array {
  const entries: Zippable = { [MANIFEST]: [strToU8(JSON.stringify(manifest)), { level: 6 }] }
  for (const asset of manifest.assets) {
    const data = files.get(asset.id)
    if (data) entries[`${ASSET_DIR}${asset.id}`] = [data, { level: 0 }]
  }
  return zipSync(entries)
}

/** v1 (phase 16): three music fades and a transition, now one. v2 (phase 20): one track.
 * v3 (phase 22): effects made of one video. */
function upgradeManifest(json: unknown, version: unknown): unknown {
  if (typeof version !== 'number' || version >= FABLE_VERSION) return json
  const old = json as { scenes?: unknown; effects?: unknown; settings?: { show?: unknown } | null }
  const upgrade = (scene: unknown) => upgradeSceneAudio(upgradeScene(scene))
  return {
    ...old,
    version: FABLE_VERSION,
    scenes: Array.isArray(old.scenes) ? old.scenes.map(upgrade) : old.scenes,
    effects: Array.isArray(old.effects) ? old.effects.map(upgradeVideoEffect) : old.effects,
    settings: old.settings && { ...old.settings, show: upgradeShowDefaults(old.settings.show) },
  }
}

export type FableContents = { manifest: FableManifest; files: Map<string, Uint8Array> }

/** Reads and checks a .fable file; throws a FableFileError saying what is wrong with it. */
export function unpackFable(bytes: Uint8Array): FableContents {
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(bytes)
  } catch (error) {
    throw new FableFileError('notFable', error)
  }
  const raw = entries[MANIFEST]
  if (!raw) throw new FableFileError('notFable')

  let json: unknown
  try {
    json = JSON.parse(strFromU8(raw))
  } catch (error) {
    throw new FableFileError('invalid', error)
  }
  const head = json as { format?: unknown; version?: unknown } | null
  if (head?.format !== FABLE_FORMAT) throw new FableFileError('notFable')
  if (typeof head.version === 'number' && head.version > FABLE_VERSION) {
    throw new FableFileError('newer')
  }
  const parsed = FableManifestSchema.safeParse(upgradeManifest(json, head.version))
  if (!parsed.success) throw new FableFileError('invalid', parsed.error)

  const files = new Map<string, Uint8Array>()
  for (const asset of parsed.data.assets) {
    const data = entries[`${ASSET_DIR}${asset.id}`]
    if (!data) throw new FableFileError('missingFile', asset.id)
    files.set(asset.id, data)
  }
  return { manifest: parsed.data, files }
}
