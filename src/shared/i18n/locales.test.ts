import { describe, expect, it } from 'vitest'

import { STATUS_IDS } from '@/domain'

import en from './locales/en/common.json'
import it_ from './locales/it/common.json'

function keysOf(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? keysOf(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )
}

describe('locales', () => {
  it('English and Italian define exactly the same keys', () => {
    expect(keysOf(en).sort()).toEqual(keysOf(it_).sort())
  })

  it('carries the notices the Fabula Ultima license asks for', () => {
    for (const { license } of [en, it_]) {
      expect(license.notice).toContain('Need Games')
      expect(license.notice).toContain('Rooster Games')
      expect(license.notice).toContain('Emanuele Galletto')
      expect(license.notice).toContain('Fabula Ultima Third-Party Tabletop License 1.0')
      expect(license.requires).toContain('Fabula Ultima')
      expect(license.ai).not.toBe('')
    }
  })

  it('has a label for every status effect', () => {
    for (const locale of [en, it_]) {
      expect(Object.keys(locale.status).sort()).toEqual([...STATUS_IDS].sort())
    }
  })
})
