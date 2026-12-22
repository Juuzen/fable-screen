import { useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { isDesktop } from '@/app/platform/desktop'
import { AssetSourceContext } from '@/app/assets/assetResolver'
import { createEmptyShow } from '@/domain'
import { EffectsFpsContext, FULL_FPS } from '@/effects'

import { displayAudio, useProgramAudio } from './audio/displayAudio'
import { VideoSoundContext } from './audio/videoSound'
import { demoBattle } from './demo/demoBattle'
import { advanceDemoShow, DEMO_STEP_MS, demoShowStart, withDemoPictures } from './demo/demoScene'
import { FxContext } from './fx/fxContext'
import { useFxStore } from './fx/fxStore'
import { ProgramScreen } from './program/ProgramScreen'
import { Stage } from './stage/Stage'
import { useDisplayStore } from './state/displayStore'
import { useLibraryFeedSync } from './state/libraryFeed'
import { useDisplaySync } from './state/useDisplaySync'

/** Goes round the demo script of `?demo=scene`, one step every DEMO_STEP_MS. */
function useSceneDemo(enabled: boolean) {
  const setShow = useDisplayStore((s) => s.setShow)

  useEffect(() => {
    if (!enabled) return
    let show = demoShowStart()
    let step = 0
    setShow(show)
    const timer = setInterval(() => {
      show = advanceDemoShow(show, ++step)
      setShow(show)
    }, DEMO_STEP_MS)
    return () => clearInterval(timer)
  }, [enabled, setShow])
}

/**
 * Player-facing screen. Read-only: it renders whatever the Master window publishes.
 * `#/display?demo=1` shows a sample encounter, handy to preview layouts and sprites;
 * `#/display?demo=scene` goes round sample scenes, a battle and a blackout, to see the
 * transitions. In the browser the first click unlocks audio playback (autoplay policy); the
 * desktop app needs no click.
 */
export function DisplayPage() {
  const { t } = useTranslation()
  // The desktop app may start sound without a click (its player window allows autoplay).
  const [started, setStarted] = useState(isDesktop)
  const [params] = useSearchParams()
  const demo = params.get('demo')
  const isSceneDemo = demo === 'scene'
  const isDemo = demo === '1' || isSceneDemo
  const battle = useDisplayStore((s) => s.battle)
  const show = useDisplayStore((s) => s.show)
  const showBattle = useDisplayStore((s) => s.showBattle)
  const setShow = useDisplayStore((s) => s.setShow)
  const fxItems = useFxStore((s) => s.items)
  const removeFx = useFxStore((s) => s.remove)
  const assets = useContext(AssetSourceContext)
  const demoAssets = useMemo(() => withDemoPictures(assets), [assets])

  useDisplaySync(!isDemo)
  useLibraryFeedSync()
  useProgramAudio(battle, show)
  useSceneDemo(isSceneDemo)

  useEffect(() => {
    if (!isDemo) return
    showBattle(demoBattle)
    if (demo === '1') setShow({ ...createEmptyShow(), mode: 'battle' })
  }, [isDemo, demo, showBattle, setShow])

  useEffect(() => {
    if (isDesktop()) displayAudio()?.unlock()
  }, [])

  return (
    <AssetSourceContext value={isSceneDemo ? demoAssets : assets}>
      <Stage>
        {battle ? (
          <FxContext value={{ items: fxItems, remove: removeFx }}>
            <VideoSoundContext value={displayAudio()}>
              <EffectsFpsContext value={FULL_FPS}>
                <ProgramScreen battle={battle} show={show} />
              </EffectsFpsContext>
            </VideoSoundContext>
          </FxContext>
        ) : (
          // No dashboard yet: a black screen, with a discreet hint for the GM.
          <div className="absolute inset-0 bg-black" data-testid="no-master">
            <p className="absolute right-8 bottom-6 text-lg text-slate-400/80">
              {t('display.masterOffline')}
            </p>
          </div>
        )}

        {!started && (
          <button
            type="button"
            onClick={() => {
              displayAudio()?.unlock()
              setStarted(true)
            }}
            className="absolute inset-0 z-[2000] flex cursor-pointer flex-col items-center justify-center gap-6 bg-black/70 text-slate-100"
          >
            <span className="font-display text-7xl tracking-widest">{t('display.start')}</span>
            <span className="text-2xl text-slate-300">{t('display.startHint')}</span>
          </button>
        )}
      </Stage>
    </AssetSourceContext>
  )
}
