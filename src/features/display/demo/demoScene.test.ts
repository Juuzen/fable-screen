import { describe, expect, it, vi } from 'vitest'

import { nullSource, type AssetSource } from '@/infra/assets/assetResolver'

import { advanceDemoShow, DEMO_SHOW_SCRIPT, demoShowStart, withDemoPictures } from './demoScene'

describe('scene demo', () => {
  it('goes round scenes, a battle and a blackout, and starts again', () => {
    let show = demoShowStart()
    expect(show.live?.sceneId).toBe('dawn')
    const seen: string[] = []
    for (let step = 1; step <= DEMO_SHOW_SCRIPT.length; step++) {
      show = advanceDemoShow(show, step)
      seen.push(
        show.blackout.on ? 'blackout' : show.mode === 'battle' ? 'battle' : show.live!.sceneId,
      )
    }
    expect(seen).toEqual(['night', 'battle', 'night', 'blackout', 'night', 'dawn'])
  })

  it('draws its own pictures and leaves every other file to the library', () => {
    const load = vi.fn<(id: string) => void>()
    const library: AssetSource = { ...nullSource, load }
    const source = withDemoPictures(library)

    expect(source.peek('demo:dawn')).toMatchObject({ kind: 'image' })
    expect(source.peek('demo:dawn')?.url).toMatch(/^data:image\/svg\+xml/)
    source.load('demo:night')
    source.load('molo.png')
    expect(load).toHaveBeenCalledExactlyOnceWith('molo.png')
    expect(source.peek('molo.png')).toBeNull()
  })
})
