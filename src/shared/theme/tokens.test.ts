import { describe, expect, it } from 'vitest'

/** Every source of the interface, as text. */
const SOURCES = import.meta.glob<string>(
  ['/src/{app,features,shared}/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'],
  { query: '?raw', import: 'default', eager: true },
)

/** Colours that belong to a drawing or to the GM, not to the theme. */
const EXCEPTIONS = [
  '/src/features/display/demo/demoScene.ts',
  '/src/features/display/hud/PlaceholderPortrait.tsx',
  '/src/features/display/scene/Backdrop.tsx',
  '/src/features/display/scene/PlaceholderSprite.tsx',
  // The colours a flash clip starts from: the GM picks them.
  '/src/features/master/studio/ClipInspector.tsx',
]

const PALETTE =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g
const HEX = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b/gi

describe('colours of the interface', () => {
  it('reads the sources', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100)
    expect(Object.keys(SOURCES)).toEqual(expect.arrayContaining(EXCEPTIONS))
  })

  it('are named by role, so a theme can change them (see src/styles/tokens.css)', () => {
    const found = Object.entries(SOURCES)
      .filter(([file]) => !EXCEPTIONS.includes(file))
      .flatMap(([file, text]) =>
        [...text.matchAll(PALETTE), ...text.matchAll(HEX)].map((match) => `${file}: ${match[0]}`),
      )
    expect(found).toEqual([])
  })
})
