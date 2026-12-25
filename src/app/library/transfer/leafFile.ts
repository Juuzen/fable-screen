import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { z } from 'zod'

import {
  AreaSchema,
  AssetMetaSchema,
  SceneSchema,
  ShowDefaultsSchema,
  SoundSettingsSchema,
  UnitSchema,
} from '@/domain'
import { StudioEffectSchema } from '@/effects'
import { ThemeSchema } from '@/shared/theme/theme'

/** Extension of the files the app exports: a zip with a manifest and the files. */
export const LEAF_EXTENSION = '.leaf'
export const LEAF_FORMAT = 'leaf-screen'
/** Bumped when the manifest changes in a way older apps cannot read. */
export const LEAF_VERSION = 1

const MANIFEST = 'manifest.json'
const ASSET_DIR = 'assets/'

/**
 * What a .leaf file holds. `areas`: some areas with their scenes and what those use (sheets,
 * effects, files). `effects`: some effects with their files. `backup`: the whole library, with its sound settings, timings and the look of the app.
 */
export const LeafManifestSchema = z.object({
  format: z.literal(LEAF_FORMAT),
  version: z.literal(LEAF_VERSION),
  scope: z.enum(['areas', 'effects', 'backup']),
  exportedAt: z.number(),
  areas: z.array(AreaSchema),
  scenes: z.array(SceneSchema),
  units: z.array(UnitSchema),
  effects: z.array(StudioEffectSchema),
  assets: z.array(AssetMetaSchema),
  settings: z
    .object({
      sounds: SoundSettingsSchema,
      show: ShowDefaultsSchema,
      /** Missing in the files made before the themes. */
      theme: ThemeSchema.optional(),
    })
    .nullable(),
})
export type LeafManifest = z.infer<typeof LeafManifestSchema>

/**
 * Why a file cannot be imported. notLeaf: not a zip, or a zip without a manifest. newer: made
 * by a newer version of the app. invalid: the manifest does not hold together. missingFile: a
 * file the manifest lists is not in the zip.
 */
export type LeafProblem = 'notLeaf' | 'newer' | 'invalid' | 'missingFile'

export class LeafFileError extends Error {
  readonly problem: LeafProblem
  constructor(problem: LeafProblem, detail?: unknown) {
    super(`Cannot read .leaf file: ${problem}`, { cause: detail })
    this.problem = problem
  }
}

/** The bytes of a .leaf file. Pictures and sounds are stored as they are (already compressed). */
export function packLeaf(
  manifest: LeafManifest,
  files: ReadonlyMap<string, Uint8Array>,
): Uint8Array {
  const entries: Zippable = { [MANIFEST]: [strToU8(JSON.stringify(manifest)), { level: 6 }] }
  for (const asset of manifest.assets) {
    const data = files.get(asset.id)
    if (data) entries[`${ASSET_DIR}${asset.id}`] = [data, { level: 0 }]
  }
  return zipSync(entries)
}

export type LeafContents = { manifest: LeafManifest; files: Map<string, Uint8Array> }

/** Reads and checks a .leaf file; throws a LeafFileError saying what is wrong with it. */
export function unpackLeaf(bytes: Uint8Array): LeafContents {
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(bytes)
  } catch (error) {
    throw new LeafFileError('notLeaf', error)
  }
  const raw = entries[MANIFEST]
  if (!raw) throw new LeafFileError('notLeaf')

  let json: unknown
  try {
    json = JSON.parse(strFromU8(raw))
  } catch (error) {
    throw new LeafFileError('invalid', error)
  }
  const head = json as { format?: unknown; version?: unknown } | null
  if (head?.format !== LEAF_FORMAT) throw new LeafFileError('notLeaf')
  if (typeof head.version === 'number' && head.version > LEAF_VERSION) {
    throw new LeafFileError('newer')
  }
  const parsed = LeafManifestSchema.safeParse(json)
  if (!parsed.success) throw new LeafFileError('invalid', parsed.error)

  const files = new Map<string, Uint8Array>()
  for (const asset of parsed.data.assets) {
    const data = entries[`${ASSET_DIR}${asset.id}`]
    if (!data) throw new LeafFileError('missingFile', asset.id)
    files.set(asset.id, data)
  }
  return { manifest: parsed.data, files }
}
