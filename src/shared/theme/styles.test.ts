import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { STYLES } from './theme'

const styles = readFileSync('src/styles/styles.css', 'utf8')
const finish = readFileSync('src/styles/finish.css', 'utf8')
const fonts = readFileSync('src/fonts/styles.css', 'utf8')
// Cinzel comes with its own package (see main.tsx).
const included = ['Cinzel', ...[...fonts.matchAll(/font-family: '([^']+)'/g)].map((m) => m[1])]

describe('the styles', () => {
  it.each(STYLES)('%s is drawn, with a font the app includes', (style) => {
    const block = styles.split(`[data-style='${style}'] {`)[1]?.split('\n  }')[0]
    const font = /--font-display: '([^']+)'/.exec(block ?? '')?.[1]
    expect(included).toContain(font)
  })

  it('have a pixel finish, with a font the app includes', () => {
    const block = finish.split("[data-finish='pixel'] {")[1]?.split('\n  }')[0]
    expect(included).toContain(/--font-display: '([^']+)'/.exec(block ?? '')?.[1])
  })

  // The build lists the licenses of what JavaScript imports: it does not see these fonts.
  it('come with the licenses of their fonts', () => {
    const licenses = readFileSync('public/licenses/style-fonts.txt', 'utf8')
    const packages = [...fonts.matchAll(/@fontsource\/[\w-]+/g)].map(([name]) => name)
    expect(packages.length).toBeGreaterThan(0)
    for (const name of packages) expect(licenses).toContain(name)
  })
})
