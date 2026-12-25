import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { STORAGE_KEYS } from '@/shared/lib/storageKeys'

import { DEFAULT_THEME } from './theme'
import { setTheme, startTheme, useTheme } from './themeStore'

const root = document.documentElement
const save = (state: unknown) =>
  localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify({ state, version: 0 }))

/** A computer set to light or dark, that can change its mind. */
function stubSystem(light: boolean) {
  const system = Object.assign(new EventTarget(), { matches: light })
  vi.stubGlobal('matchMedia', () => system)
  return (next: boolean) => {
    system.matches = next
    system.dispatchEvent(new Event('change'))
  }
}

describe('theme', () => {
  let stop = () => {}
  const start = () => {
    stop = startTheme()
  }
  beforeEach(() => {
    localStorage.clear()
    useTheme.setState(DEFAULT_THEME)
  })
  afterEach(() => {
    stop()
    vi.unstubAllGlobals()
  })

  it('is the blue, dark one until the GM chooses', () => {
    start()
    expect(root.dataset).toMatchObject({ palette: 'blue', mode: 'dark' })
  })

  it('writes the choice on the page at once, and keeps it', () => {
    start()
    setTheme({ palette: 'teal' })
    setTheme({ mode: 'light' })
    expect(root.dataset).toMatchObject({ palette: 'teal', mode: 'light' })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.theme)!).state).toEqual({
      palette: 'teal',
      mode: 'light',
    })
  })

  it.each([
    ['an unknown value', { palette: 'pink', mode: 'light' }, { palette: 'blue', mode: 'light' }],
    ['a missing value', { palette: 'brass' }, { palette: 'brass', mode: 'dark' }],
    ['something else entirely', 'oops', { palette: 'blue', mode: 'dark' }],
  ])('reads %s without breaking', async (_, saved, expected) => {
    save(saved)
    await useTheme.persist.rehydrate()
    expect(useTheme.getState()).toEqual(expected)
  })

  it('follows a change made in the other window', () => {
    start()
    save({ palette: 'violet', mode: 'light' })
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.theme }))
    expect(root.dataset).toMatchObject({ palette: 'violet', mode: 'light' })
  })

  it('follows the computer, when asked to', () => {
    const switchTo = stubSystem(true)
    setTheme({ mode: 'system' })
    start()
    expect(root.dataset.mode).toBe('light')
    switchTo(false)
    expect(root.dataset.mode).toBe('dark')
    setTheme({ mode: 'light' })
    switchTo(false)
    expect(root.dataset.mode).toBe('light')
  })
})
