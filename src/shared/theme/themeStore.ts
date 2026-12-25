import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { STORAGE_KEYS } from '@/shared/lib/storageKeys'

import { DEFAULT_THEME, paletteWith, ThemeSchema, type Style, type Theme } from './theme'

/** The theme in use: one for the whole app, kept in localStorage like the language. */
export const useTheme = create<Theme>()(
  persist((): Theme => DEFAULT_THEME, {
    name: STORAGE_KEYS.theme,
    storage: createJSONStorage(() => localStorage),
    merge: (saved) => ThemeSchema.catch(DEFAULT_THEME).parse(saved),
  }),
)

export const setTheme = (changes: Partial<Theme>) => useTheme.setState(changes)

export const setStyle = (style: Style) =>
  useTheme.setState((theme) => ({ style, palette: paletteWith(theme, style) }))

/**
 * Writes the theme on the page, where the stylesheets read it, and keeps it up to date: with the
 * GM's choices, with those made in the other window, with the computer's setting. Runs before the
 * first render, so the page never shows another theme. Returns how to stop.
 */
export function startTheme(): () => void {
  const systemLight = window.matchMedia?.('(prefers-color-scheme: light)')
  const apply = () => {
    const { style, finish, palette, mode } = useTheme.getState()
    const { dataset } = document.documentElement
    dataset.style = style
    dataset.finish = finish
    dataset.palette = palette
    dataset.mode = mode === 'system' ? (systemLight?.matches ? 'light' : 'dark') : mode
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS.theme) void useTheme.persist.rehydrate()
  }
  apply()
  const unsubscribe = useTheme.subscribe(apply)
  systemLight?.addEventListener('change', apply)
  window.addEventListener('storage', onStorage)
  return () => {
    unsubscribe()
    systemLight?.removeEventListener('change', apply)
    window.removeEventListener('storage', onStorage)
  }
}
