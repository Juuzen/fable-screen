import { library as defaultLibrary, type Library } from '@/app/library/library'
import { showStore as defaultShowStore, type ShowStore } from '@/app/store'
import { audioFromLive, isNarrativeScene, type SceneAudio } from '@/domain'

type Deps = { library?: Library; store?: ShowStore }

/**
 * "Save in the scene": the scene on air keeps the sound and the effects as the GM set them live,
 * and will come back like this. Encounters never change from the live screen.
 */
export async function saveLiveScene({
  library = defaultLibrary,
  store = defaultShowStore,
}: Deps = {}): Promise<void> {
  const { show } = store.getState()
  if (show.mode !== 'scene' || !show.live) return
  const scene = await library.getScene(show.live.sceneId)
  if (!scene || !isNarrativeScene(scene)) return
  const { music, ambient } = show.audio
  const playing: SceneAudio = {
    music: music ? [{ id: 'live', assetId: music.assetId, settings: {} }] : [],
    defaultMusicId: null,
    ambient: ambient.map((a) => ({ id: a.id, assetId: a.assetId, settings: {}, pauses: null })),
  }
  const [defaults, sources] = await Promise.all([
    library.getShowDefaults(),
    library.audioSources(playing),
  ])
  const newId = () => crypto.randomUUID()
  await library.saveScene({
    ...scene,
    effects: show.effects,
    audio: audioFromLive(scene.audio, show.audio, sources, defaults.musicFadeSeconds, newId),
  })
}
