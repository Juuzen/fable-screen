import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { MODES, PALETTES, type Palette } from '@/shared/theme/theme'
import { setTheme, useTheme } from '@/shared/theme/themeStore'

import { LibraryBlock } from '../assets/LibraryPage'

type ChoicesProps<T extends string> = {
  /** Names the group, and ties its radios together. */
  name: string
  legend: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  className: string
  children: (option: T) => ReactNode
}

/** A row of cards, one of them chosen: radios, so the arrow keys move the choice. */
function Choices<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  className,
  children,
}: ChoicesProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">
        {legend}
      </legend>
      <div className={className}>
        {options.map((option) => (
          <label
            key={option}
            className="flex cursor-pointer flex-col gap-2 rounded-lg p-2 text-sm text-ink-soft ring-1 ring-edge transition-colors hover:bg-raised/60 has-checked:bg-command/20 has-checked:text-ink-strong has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {children(option)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A game window on the console, drawn in the colours of a palette. */
function PaletteSample({ palette }: { palette: Palette }) {
  return (
    <span
      aria-hidden="true"
      data-palette={palette}
      className="flex flex-col gap-2 rounded-md bg-canvas p-2 ring-1 ring-line"
    >
      <span className="jrpg-window flex h-auto! flex-col gap-1.5 px-3! py-2!">
        <span className="font-display text-sm leading-none font-semibold">Aa</span>
        <span className="h-1.5 rounded-full bg-linear-to-r from-hp to-hp-glint" />
      </span>
      <span className="flex gap-1.5">
        <span className="h-4 flex-1 rounded bg-command" />
        <span className="h-4 flex-1 rounded bg-raised ring-1 ring-stroke" />
      </span>
    </span>
  )
}

/** How the app looks, on both screens. Every choice applies at once. */
export function AppearanceBlock() {
  const { t } = useTranslation()
  const { palette, mode } = useTheme()
  return (
    <LibraryBlock title={t('appearance.title')} hint={t('appearance.hint')}>
      <Choices
        name="palette"
        legend={t('appearance.palette')}
        options={PALETTES}
        value={palette}
        onChange={(next) => setTheme({ palette: next })}
        className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3"
      >
        {(option) => (
          <>
            <PaletteSample palette={option} />
            {t(`appearance.palettes.${option}`)}
          </>
        )}
      </Choices>
      <Choices
        name="mode"
        legend={t('appearance.mode')}
        options={MODES}
        value={mode}
        onChange={(next) => setTheme({ mode: next })}
        className="flex flex-wrap gap-3"
      >
        {(option) => <span className="px-2">{t(`appearance.modes.${option}`)}</span>}
      </Choices>
      <p className="max-w-prose text-sm text-muted">{t('appearance.modeHint')}</p>
    </LibraryBlock>
  )
}
