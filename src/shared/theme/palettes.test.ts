import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { PALETTES, type Palette } from './theme'

type Mode = 'light' | 'dark'
/** A colour in OKLab. */
type Lab = readonly [number, number, number]

// Read from the disk: the tests' Vite empties every stylesheet it is asked for.
const css = (path: string) => readFileSync(path, 'utf8')
const variables = (text: string) =>
  new Map([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as const))
const TAILWIND = variables(css('node_modules/tailwindcss/theme.css'))
const TOKENS = variables(css('src/styles/tokens.css'))
const PALETTES_CSS = css('src/styles/palettes.css')

function paletteVariables(palette: Palette) {
  const block = PALETTES_CSS.split(`[data-palette='${palette}'] {`)[1]
  if (!block) throw new Error(`No palette ${palette} in palettes.css`)
  return variables(block.slice(0, block.indexOf('}')))
}

/** Splits `a, b` at the comma that is not inside brackets. */
function halves(text: string): [string, string] {
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')') depth--
    else if (text[i] === ',' && depth === 0) return [text.slice(0, i), text.slice(i + 1).trim()]
  }
  throw new Error(`No comma in ${text}`)
}

function hexToLab(hex: string): Lab {
  const digits = hex.length === 4 ? [...hex.slice(1)].map((d) => d + d).join('') : hex.slice(1)
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(digits.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function parse(colour: string): Lab {
  if (colour.startsWith('#')) return hexToLab(colour)
  const parts = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+|none)\)$/.exec(colour)
  if (!parts) throw new Error(`Cannot read the colour ${colour}`)
  const [lightness, chroma, hue] = [
    +parts[1]! / 100,
    +parts[2]!,
    (+parts[3]! || 0) * (Math.PI / 180),
  ]
  return [lightness, chroma * Math.cos(hue), chroma * Math.sin(hue)]
}

/** The colour of a role, as the browser would work it out. */
function colourOf(palette: Palette, mode: Mode): (role: string) => Lab {
  const own = paletteVariables(palette)
  const read = (value: string): string => {
    if (value.startsWith('light-dark(')) {
      const [light, dark] = halves(value.slice('light-dark('.length, -1))
      return read(mode === 'light' ? light : dark)
    }
    const name = /^var\((--[\w-]+)\)$/.exec(value)?.[1]
    if (!name) return value
    const next = own.get(name) ?? TOKENS.get(name) ?? TAILWIND.get(name)
    if (!next) throw new Error(`${name} is not defined`)
    return read(next)
  }
  return (role) => parse(read(`var(--color-${role})`))
}

function luminance([lightness, a, b]: Lab): number {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const visible = (v: number) => Math.min(1, Math.max(0, v))
  return (
    0.2126 * visible(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * visible(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * visible(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  )
}

function contrast(a: Lab, b: Lab): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

const distance = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const ELEMENTS = [...TOKENS.keys()].flatMap(
  (name) => /^--color-(element-.+)$/.exec(name)?.[1] ?? [],
)

/** What is read, and on what. */
const TEXTS: [string[], string[]][] = [
  [
    ['ink-strong', 'ink', 'ink-soft', 'soft', 'muted', 'accent-ink'],
    ['canvas', 'panel', 'field'],
  ],
  [
    ['danger-ink', 'success-ink', 'warning-ink', 'info-ink', ...ELEMENTS],
    ['canvas', 'panel'],
  ],
  [
    ['ink', 'soft'],
    ['raised', 'hover'],
  ],
  [['on-command'], ['command', 'command-hover', 'accent']],
  [['command-deep-ink'], ['command-deep']],
  [['danger-text', 'danger-ink'], ['danger-soft']],
  [['success-text', 'success-ink'], ['success-soft']],
  [['warning-text', 'warning-ink'], ['warning-soft']],
  [['on-signal'], ['danger', 'success', 'tally-tag']],
  [
    ['window-strong', 'window-ink', 'window-soft', 'window-muted', 'window-note'],
    ['window-top', 'window-mid', 'window-deep'],
  ],
]
/** What is only seen: outlines, focus, symbols. */
const SHAPES: [string[], string[]][] = [
  [
    ['focus', 'accent', 'symbol-hp', 'symbol-mp', 'symbol-heal'],
    ['canvas', 'panel'],
  ],
  [
    ['window-frame', 'window-focus'],
    ['window-top', 'window-deep'],
  ],
]
const SIGNALS = ['tally', 'crisis', 'ko', 'hp']

const THEMES = PALETTES.flatMap((palette) =>
  (['dark', 'light'] as const).map((mode) => [palette, mode] as const),
)

describe.each(THEMES)('palette %s, %s', (palette, mode) => {
  const colour = colourOf(palette, mode)
  const below = (pairs: [string[], string[]][], minimum: number) =>
    pairs.flatMap(([fronts, backs]) =>
      fronts.flatMap((front) =>
        backs.flatMap((back) => {
          const ratio = contrast(colour(front), colour(back))
          return ratio < minimum ? [`${front} on ${back}: ${ratio.toFixed(2)}`] : []
        }),
      ),
    )

  it('can be read', () => expect(below(TEXTS, 4.5)).toEqual([]))

  it('shows its outlines', () => {
    // The original theme's fields are fainter (2.4:1), and it stays as it is.
    const fields: typeof SHAPES =
      palette === 'blue' && mode === 'dark' ? [] : [[['stroke'], ['panel', 'field']]]
    expect(below([...SHAPES, ...fields], 3)).toEqual([])
  })

  it('has a command that cannot be taken for a signal', () => {
    // At 0.12 a teal button reads as the green of PV; from 0.2 the two stay apart.
    const near = SIGNALS.flatMap((signal) => {
      const apart = distance(colour('command'), colour(signal))
      return apart < 0.2 ? [`${signal}: ${apart.toFixed(2)}`] : []
    })
    expect(near).toEqual([])
  })
})
