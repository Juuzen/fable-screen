import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  applyShowCommand,
  createEmptyBattle,
  createEmptyShow,
  DEFAULT_FRAMING,
  createNarrativeScene,
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type NarrativeScene,
  type ShowState,
} from '@/domain'
import { AssetResolverProvider } from '@/app/assets/AssetResolverProvider'
import type { ResolvedAsset } from '@/app/assets/assetResolver'
import type { AudioEngine } from '@/infra/audio/audioEngine'

import { ProgramScreen } from '../program/ProgramScreen'
import { VideoSoundContext } from './videoSound'

const files = (id: string): ResolvedAsset => ({
  url: `blob:${id}`,
  kind: id.endsWith('.mp4') ? 'video' : 'image',
})

function videoScene(id: string, videoAudio: boolean) {
  const base = createNarrativeScene(id, id) as NarrativeScene
  return resolveLiveScene(
    {
      ...base,
      areaId: 'a',
      order: 0,
      updatedAt: 0,
      media: { assetId: `${id}.mp4`, videoAudio, framing: DEFAULT_FRAMING },
      audio: { ...base.audio, fadeSeconds: 3 },
    },
    DEFAULT_SHOW_DEFAULTS,
  )
}

function fakeEngine() {
  const release = vi.fn<(seconds: number) => void>()
  const attachElement = vi.fn<AudioEngine['attachElement']>(() => ({ release }))
  return { engine: { attachElement } as unknown as AudioEngine, attachElement, release }
}

function renderWith(engine: AudioEngine | null, show: ShowState) {
  const ui = (s: ShowState) => (
    <AssetResolverProvider resolver={files}>
      <VideoSoundContext value={engine}>
        <ProgramScreen battle={createEmptyBattle()} show={s} />
      </VideoSoundContext>
    </AssetResolverProvider>
  )
  const result = render(ui(show))
  return (s: ShowState) => result.rerender(ui(s))
}

afterEach(() => vi.useRealTimers())

describe('scene video sound', () => {
  it('plays through the engine, fading in and out with the scene', () => {
    const { engine, attachElement, release } = fakeEngine()
    const onAir = applyShowCommand(createEmptyShow(), {
      type: 'GO_LIVE',
      scene: videoScene('mare', true),
    })
    const update = renderWith(engine, onAir)
    const video = screen.getByTestId('background-video') as HTMLVideoElement
    expect(video.muted).toBe(false)
    expect(attachElement).toHaveBeenCalledWith(video, 3)

    act(() =>
      update(applyShowCommand(onAir, { type: 'GO_LIVE', scene: videoScene('bosco', false) })),
    )
    expect(release).toHaveBeenCalledWith(3)
  })

  it('stays muted when the scene does not ask for it, and in the Master previews', () => {
    const { engine, attachElement } = fakeEngine()
    const silent = applyShowCommand(createEmptyShow(), {
      type: 'GO_LIVE',
      scene: videoScene('mare', false),
    })
    renderWith(engine, silent)
    expect((screen.getByTestId('background-video') as HTMLVideoElement).muted).toBe(true)
    expect(attachElement).not.toHaveBeenCalled()
  })

  it('without an engine (the Master), even a video with sound is muted', () => {
    const loud = applyShowCommand(createEmptyShow(), {
      type: 'GO_LIVE',
      scene: videoScene('mare', true),
    })
    renderWith(null, loud)
    expect((screen.getByTestId('background-video') as HTMLVideoElement).muted).toBe(true)
  })
})
