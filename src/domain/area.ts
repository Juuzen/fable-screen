import { z } from 'zod'

import { AssetIdSchema } from './asset'

export const MAX_AREA_NAME = 60

/**
 * A place of the campaign ("Porto di Nerea", "Foresta"…) that groups the scenes shown there.
 * The cover image is only for the GM: it never reaches the player screen.
 */
export const AreaSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(MAX_AREA_NAME),
  coverAssetId: AssetIdSchema.nullable(),
  /** Position in the GM's list of areas, from 0. */
  order: z.int().min(0),
  updatedAt: z.number(),
})
export type Area = z.infer<typeof AreaSchema>
