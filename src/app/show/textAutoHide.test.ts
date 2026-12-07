import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createShowStore, type ShowStore } from '@/app/store'
import {
  createNarrativeScene,
  createTextOverlay,
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type NarrativeScene,
  type TextOverlay,
} from '@/domain'

import { startTextAutoHide } from './textAutoHide'

const title: TextOverlay = { ...createTextOverlay('title', 'Porto di Nerea'), autoHideSeconds: 5 }
const date: TextOverlay = { ...createTextOverlay('date', 'Anno 1012'), autoHideSeconds: null }
const later: TextOverlay = {
  ...createTextOverlay('later', 'Più tardi'),
  autoShow: false,
  autoHideSeconds: 3,
}

const molo = resolveLiveScene(
  {
    ...(createNarrativeScene('molo', 'Il molo') as NarrativeScene),
    areaId: 'a',
    order: 0,
    updatedAt: 0,
    texts: [title, date, later],
  },
  DEFAULT_SHOW_DEFAULTS,
)

let store: ShowStore
let stop: () => void
const visible = (id: string) => store.getState().show.textVisibility[id]
const show = (textId: string, on = true) =>
  store.getState().dispatch({ type: 'SET_TEXT_VISIBLE', textId, visible: on })

beforeEach(() => {
  vi.useFakeTimers()
  store = createShowStore({ storage: null })
  stop = startTextAutoHide(store)
})

afterEach(() => {
  stop()
  vi.useRealTimers()
})

describe('startTextAutoHide', () => {
  it('starts with the texts that show with the scene, and hides each after its time', () => {
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })
    expect(visible('title')).toBe(true)
    expect(visible('date')).toBe(true)
    expect(visible('later')).toBe(false)

    vi.advanceTimersByTime(4999)
    expect(visible('title')).toBe(true)
    vi.advanceTimersByTime(1)
    expect(visible('title')).toBe(false)

    // No auto-hide: it stays until the GM hides it.
    vi.advanceTimersByTime(60_000)
    expect(visible('date')).toBe(true)
  })

  it('times a text shown by hand from the moment it appears', () => {
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })
    vi.advanceTimersByTime(10_000)
    show('later')

    vi.advanceTimersByTime(2999)
    expect(visible('later')).toBe(true)
    vi.advanceTimersByTime(1)
    expect(visible('later')).toBe(false)
  })

  it('starts the time over when the GM hides a text and shows it again', () => {
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })
    vi.advanceTimersByTime(4000)
    show('title', false)
    show('title')

    vi.advanceTimersByTime(4000)
    expect(visible('title')).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(visible('title')).toBe(false)
  })

  it('starts the time over when the scene goes on air again', () => {
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })
    vi.advanceTimersByTime(4000)
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })

    vi.advanceTimersByTime(4000)
    expect(visible('title')).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(visible('title')).toBe(false)
  })

  it('times a text already on screen when the Master opens', () => {
    stop()
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })
    stop = startTextAutoHide(store)

    vi.advanceTimersByTime(5000)
    expect(visible('title')).toBe(false)
  })

  it('stops hiding anything once stopped', () => {
    store.getState().dispatch({ type: 'GO_LIVE', scene: molo })
    stop()
    vi.advanceTimersByTime(60_000)
    expect(visible('title')).toBe(true)
  })
})
