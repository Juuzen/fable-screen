import {
  applyShowCommand,
  createEmptyShow,
  DEFAULT_FRAMING,
  EMPTY_HEADING,
  NO_AUDIO,
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type LiveScene,
  type NarrativeScene,
  type ShowCommand,
  type ShowState,
} from '@/domain'
import type { AssetSource, ResolvedAsset } from '@/app/assets/assetResolver'

/** Built-in pictures of the demo, drawn as SVG so the demo needs no file of the library. */
const DEMO_PICTURES: Record<string, string> = {
  'demo:dawn': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
    <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b1b4f"/><stop offset=".55" stop-color="#c8607a"/>
      <stop offset="1" stop-color="#f6c27a"/></linearGradient></defs>
    <rect width="1920" height="1080" fill="url(#s)"/>
    <circle cx="1280" cy="700" r="150" fill="#ffe6a8"/>
    <path d="M0 760 L320 600 L620 740 L980 560 L1340 760 L1660 640 L1920 720 V1080 H0Z" fill="#1d1533"/>
    <path d="M0 880 L420 780 L900 900 L1400 800 L1920 900 V1080 H0Z" fill="#0f0b1f"/>
  </svg>`,
  'demo:night': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
    <defs><radialGradient id="n" cx=".5" cy="1.1" r="1.1">
      <stop offset="0" stop-color="#2c3d6b"/><stop offset=".6" stop-color="#0d1430"/>
      <stop offset="1" stop-color="#03040c"/></radialGradient></defs>
    <rect width="1920" height="1080" fill="url(#n)"/>
    <path d="M560 175 A90 90 0 1 0 610 330 A75 75 0 1 1 560 175Z" fill="#e8ecff"/>
    <g fill="#fff"><circle cx="1200" cy="160" r="3"/><circle cx="1500" cy="320" r="2"/>
      <circle cx="300" cy="480" r="2"/><circle cx="1720" cy="120" r="3"/><circle cx="900" cy="380" r="2"/></g>
    <path d="M0 820 Q480 700 960 820 T1920 800 V1080 H0Z" fill="#070a18"/>
  </svg>`,
}

const demoAsset = (svg: string): ResolvedAsset => ({
  url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  kind: 'image',
})

/** The library's files, plus the demo pictures. */
export function withDemoPictures(source: AssetSource): AssetSource {
  const pictures = new Map(Object.entries(DEMO_PICTURES).map(([id, svg]) => [id, demoAsset(svg)]))
  return {
    peek: (id) => pictures.get(id) ?? source.peek(id),
    load: (id) => {
      if (!pictures.has(id)) source.load(id)
    },
    subscribe: source.subscribe,
  }
}

function demoScene(id: string, name: string, picture: string, fadeSeconds: number): LiveScene {
  const scene: NarrativeScene = {
    id,
    kind: 'narrative',
    areaId: 'demo',
    order: 0,
    name,
    updatedAt: 0,
    media: { assetId: picture, videoAudio: false, framing: DEFAULT_FRAMING },
    heading: EMPTY_HEADING,
    texts: [],
    audio: NO_AUDIO,
    effects: [],
    fadeSeconds,
  }
  return resolveLiveScene(scene, DEFAULT_SHOW_DEFAULTS)
}

/**
 * What `#/display?demo=scene` goes through, one step every few seconds, round and round:
 * two scenes crossfading, a battle taking the screen and giving it back, a blackout.
 */
export const DEMO_SHOW_SCRIPT: readonly ShowCommand[] = [
  { type: 'GO_LIVE', scene: demoScene('dawn', 'Alba', 'demo:dawn', 2) },
  { type: 'GO_LIVE', scene: demoScene('night', 'Notte', 'demo:night', 2) },
  { type: 'ENTER_BATTLE' },
  { type: 'EXIT_BATTLE' },
  { type: 'SET_BLACKOUT', on: true },
  { type: 'SET_BLACKOUT', on: false },
]

export const DEMO_STEP_MS = 5000

/** Plays the n-th step of the demo script (n from 0, wrapping around) on the show. */
export function advanceDemoShow(show: ShowState, step: number): ShowState {
  const command = DEMO_SHOW_SCRIPT[step % DEMO_SHOW_SCRIPT.length]
  return command ? applyShowCommand(show, command) : show
}

/** Where the demo starts: the first scene on air. */
export const demoShowStart = (): ShowState => advanceDemoShow(createEmptyShow(), 0)
