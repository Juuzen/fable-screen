// @vitest-environment node
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { mimeTypeOf, resolveAppFile } from './appProtocol.js'

const root = path.resolve('/app/dist')

describe('app:// protocol', () => {
  it('maps a request to the file inside the build', () => {
    expect(resolveAppFile(root, 'app://leaf-screen/assets/index-abc.js')).toBe(
      path.join(root, 'assets', 'index-abc.js'),
    )
  })

  it('serves index.html at the root, ignoring query and hash', () => {
    expect(resolveAppFile(root, 'app://leaf-screen/')).toBe(path.join(root, 'index.html'))
    expect(resolveAppFile(root, 'app://leaf-screen/index.html?x=1#/display')).toBe(
      path.join(root, 'index.html'),
    )
  })

  it('decodes encoded names', () => {
    expect(resolveAppFile(root, 'app://leaf-screen/fonts/my%20font.woff2')).toBe(
      path.join(root, 'fonts', 'my font.woff2'),
    )
  })

  it('never leaves the build folder', () => {
    const attempts = [
      'app://leaf-screen/../secrets.txt',
      'app://leaf-screen/%2e%2e/%2e%2e/secrets.txt',
      'app://leaf-screen/..%2F..%2Fsecrets.txt',
      'app://leaf-screen/..%5C..%5Csecrets.txt',
      'app://leaf-screen/assets/%2E%2E%5C%2E%2E%5C%2E%2E%5Csecrets.txt',
    ]
    // Each one is either refused, or normalised back inside the build (the URL parser drops `..`).
    const escaped = attempts
      .map((attempt) => resolveAppFile(root, attempt))
      .filter((file) => file !== null && path.relative(root, file).startsWith('..'))
    expect(escaped).toEqual([])
    expect(resolveAppFile(root, 'app://leaf-screen/..%5C..%5Csecrets.txt')).toBeNull()
  })

  it('refuses other hosts, other schemes and malformed URLs', () => {
    expect(resolveAppFile(root, 'app://elsewhere/index.html')).toBeNull()
    expect(resolveAppFile(root, 'file:///app/dist/index.html')).toBeNull()
    expect(resolveAppFile(root, 'not a url')).toBeNull()
    expect(resolveAppFile(root, 'app://leaf-screen/%E0%A4%A')).toBeNull()
  })

  it('knows the types the app ships', () => {
    expect(mimeTypeOf('a/index.html')).toMatch(/^text\/html/)
    expect(mimeTypeOf('a/b.JS')).toMatch(/^text\/javascript/)
    expect(mimeTypeOf('font.woff2')).toBe('font/woff2')
    expect(mimeTypeOf('font.otf')).toBe('font/otf')
    expect(mimeTypeOf('unknown.bin')).toBe('application/octet-stream')
  })
})
