// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createDesktopSettings } from './desktopSettings.js'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'fable-screen-settings-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('desktop settings', () => {
  it('starts from the defaults', async () => {
    expect(await createDesktopSettings(dir).read()).toEqual({ displayId: null })
  })

  it('keeps the chosen monitor across restarts', async () => {
    await createDesktopSettings(dir).update({ displayId: 42 })
    expect(await createDesktopSettings(dir).read()).toEqual({ displayId: 42 })
    const raw = JSON.parse(await readFile(path.join(dir, 'desktop-settings.json'), 'utf8'))
    expect(raw).toEqual({ displayId: 42 })
  })

  it('reads a damaged file as defaults', async () => {
    await writeFile(path.join(dir, 'desktop-settings.json'), '{ not json')
    expect(await createDesktopSettings(dir).read()).toEqual({ displayId: null })
    await writeFile(path.join(dir, 'desktop-settings.json'), '{"displayId":"tv"}')
    expect(await createDesktopSettings(dir).read()).toEqual({ displayId: null })
  })
})
