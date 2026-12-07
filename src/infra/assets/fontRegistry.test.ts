import { describe, expect, it, vi } from 'vitest'

import { createFontRegistry } from './fontRegistry'

function fakeEnv(load: () => Promise<unknown> = () => Promise.resolve()) {
  const created: { family: string; source: string }[] = []
  const add = vi.fn<(face: never) => void>()
  class FakeFace {
    load = load
    constructor(family: string, source: string) {
      created.push({ family, source })
    }
  }
  return { env: { FontFace: FakeFace, fonts: { add } }, created, add }
}

describe('createFontRegistry', () => {
  it('loads an uploaded font under its family, then adds it to the document', async () => {
    const { env, created, add } = fakeEnv()
    const registry = createFontRegistry(env)

    await expect(registry.register('fs-font-a', 'blob:a')).resolves.toBe(true)

    expect(created).toEqual([{ family: 'fs-font-a', source: 'url("blob:a")' }])
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('registers each font once, however many texts use it', async () => {
    const { env, created, add } = fakeEnv()
    const registry = createFontRegistry(env)

    await Promise.all([
      registry.register('fs-font-a', 'blob:a'),
      registry.register('fs-font-a', 'blob:a'),
    ])
    await registry.register('fs-font-a', 'blob:a')

    expect(created).toHaveLength(1)
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('leaves out a file the browser cannot read as a font', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { env, add } = fakeEnv(() => Promise.reject(new Error('bad font')))
    const registry = createFontRegistry(env)

    await expect(registry.register('fs-font-bad', 'blob:bad')).resolves.toBe(false)
    expect(add).not.toHaveBeenCalled()
  })

  it('does nothing where the FontFace API is missing', async () => {
    const registry = createFontRegistry({})
    await expect(registry.register('fs-font-a', 'blob:a')).resolves.toBe(false)
  })
})
