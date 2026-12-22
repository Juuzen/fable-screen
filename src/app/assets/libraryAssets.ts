import { createBlobAssetSource } from './assetResolver'

import { library } from '../library/library'

/** The app's files, read from the library (both windows: same origin, same database). */
export const libraryAssetSource = createBlobAssetSource((id) => library.getAssetBlob(id))
