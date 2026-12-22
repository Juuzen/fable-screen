import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { createStore, type StoreApi } from 'zustand/vanilla'

import {
  applyShowCommand,
  createEmptyShow,
  ShowStateSchema,
  upgradeScene,
  type ShowCommand,
  type ShowState,
} from '@/domain'
import { createEventBus, type EventBus } from '@/shared/lib/eventBus'
import { STORAGE_KEYS } from '@/shared/lib/storageKeys'

export const SHOW_STORAGE_KEY = STORAGE_KEYS.show
export const SHOW_STORAGE_VERSION = 2

export type ShowStoreState = {
  show: ShowState
  dispatch: (command: ShowCommand) => ShowState
}

/** `changes` publishes every new state; the sync layer forwards it to the Display. */
export type ShowStore = StoreApi<ShowStoreState> & { changes: EventBus<ShowState> }

export type ShowStoreOptions = {
  /** Where to persist what is on air. `null` disables persistence (e.g. tests). */
  storage?: StateStorage | null
}

type PersistedShow = { show: ShowState }

/** Bump SHOW_STORAGE_VERSION and extend this when the shape changes. */
function migratePersistedShow(persisted: unknown, version: number): PersistedShow {
  const data = persisted as { show?: Record<string, unknown> } | undefined
  if (version >= 2 || !data?.show) return persisted as PersistedShow
  // v2: one fade for the picture and one for the music; the show says how long a change lasts.
  const { fadeSeconds } = createEmptyShow()
  const show = { fadeSeconds, ...data.show, live: upgradeScene(data.show.live) }
  return { show } as PersistedShow
}

/** Validates whatever was found in storage; corrupt data falls back to an empty screen. */
function mergePersisted(persisted: unknown, current: ShowStoreState): ShowStoreState {
  const show = (persisted as Partial<PersistedShow> | undefined)?.show
  if (show === undefined) return current
  const parsed = ShowStateSchema.safeParse(show)
  if (!parsed.success) {
    console.warn('Ignoring invalid persisted show', parsed.error)
    return current
  }
  return { ...current, show: parsed.data }
}

/**
 * What is on the player screen, owned by the Master: it survives a reload of the Master, so
 * the players keep seeing the same scene.
 */
export function createShowStore(options: ShowStoreOptions = {}): ShowStore {
  const storage = options.storage === undefined ? localStorage : options.storage
  const changes = createEventBus<ShowState>()

  const creator = (
    set: StoreApi<ShowStoreState>['setState'],
    get: StoreApi<ShowStoreState>['getState'],
  ): ShowStoreState => ({
    show: createEmptyShow(),
    dispatch(command) {
      const { show } = get()
      const next = applyShowCommand(show, command)
      if (next !== show) {
        set({ show: next })
        changes.emit(next)
      }
      return next
    },
  })

  const store =
    storage === null
      ? createStore<ShowStoreState>()(creator)
      : createStore<ShowStoreState>()(
          persist(creator, {
            name: SHOW_STORAGE_KEY,
            version: SHOW_STORAGE_VERSION,
            storage: createJSONStorage<PersistedShow>(() => storage),
            partialize: (s): PersistedShow => ({ show: s.show }),
            merge: mergePersisted,
            migrate: migratePersistedShow,
          }),
        )

  return Object.assign(store, { changes })
}
