// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { FABULA_LICENSE_URL, isLicenseUrl } from './license.js'

describe('the link to the Fabula Ultima license', () => {
  it('is the only address that leaves the app', () => {
    expect(isLicenseUrl(FABULA_LICENSE_URL)).toBe(true)
    for (const url of [
      `${FABULA_LICENSE_URL}?x=1`,
      FABULA_LICENSE_URL.replace('https:', 'http:'),
      FABULA_LICENSE_URL.replace('need.games', 'need.games.example.com'),
      'https://need.games/',
      'file:///C:/Windows/System32/calc.exe',
      '',
    ]) {
      expect(isLicenseUrl(url)).toBe(false)
    }
  })
})
