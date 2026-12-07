import { useEffect } from 'react'

import { showStore as defaultShowStore, type ShowStore } from '@/app/store'
import type { ShowState } from '@/domain'

type Timers = {
  setTimeout: (callback: () => void, ms: number) => unknown
  clearTimeout: (handle: never) => void
}

/** One timer per text on screen with an auto-hide, for this airing and this duration. */
function timedTexts(show: ShowState): Map<string, { textId: string; seconds: number }> {
  const timed = new Map<string, { textId: string; seconds: number }>()
  for (const text of show.live?.texts ?? []) {
    if (text.autoHideSeconds === null || show.textVisibility[text.id] !== true) continue
    timed.set(`${show.cue}:${text.id}:${text.autoHideSeconds}`, {
      textId: text.id,
      seconds: text.autoHideSeconds,
    })
  }
  return timed
}

/**
 * Hides each text with an auto-hide once it has been on screen that long. The Master hides
 * it (not the Display), so its toggles always tell the truth. Showing a text again, putting
 * the scene on air again or changing the duration starts its timer over. Returns the stop.
 */
export function startTextAutoHide(
  store: ShowStore = defaultShowStore,
  timers: Timers = globalThis,
): () => void {
  const running = new Map<string, unknown>()

  const sync = (show: ShowState) => {
    const wanted = timedTexts(show)
    for (const [key, handle] of running) {
      if (wanted.has(key)) continue
      timers.clearTimeout(handle as never)
      running.delete(key)
    }
    for (const [key, { textId, seconds }] of wanted) {
      if (running.has(key)) continue
      const handle = timers.setTimeout(() => {
        running.delete(key)
        store.getState().dispatch({ type: 'SET_TEXT_VISIBLE', textId, visible: false })
      }, seconds * 1000)
      running.set(key, handle)
    }
  }

  sync(store.getState().show)
  const unsubscribe = store.subscribe((state) => sync(state.show))
  return () => {
    unsubscribe()
    for (const handle of running.values()) timers.clearTimeout(handle as never)
    running.clear()
  }
}

/** Runs the text auto-hide in the Master shell, whichever section is open. */
export function useTextAutoHide(store: ShowStore = defaultShowStore): void {
  useEffect(() => startTextAutoHide(store), [store])
}
