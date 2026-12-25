import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PixelIcon } from './PixelIcon'
import { PIXEL_ICONS } from './pixelIcons'

describe('the pixel icons', () => {
  it.each(Object.entries(PIXEL_ICONS))('%s has rows of the same length', (_, rows) => {
    expect(rows.join('\n')).toMatch(/^[#.\n]+$/)
    expect(new Set(rows.map((row) => row.length)).size).toBe(1)
  })

  it('draws each run of squares once', () => {
    const { container } = render(<PixelIcon name="cursor" />)
    expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 5 7')
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M0 0h2v1h-2zM0 1h3v1h-3z/)
  })
})
