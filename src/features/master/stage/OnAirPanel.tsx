import { Moon, Music, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssetMeta } from '@/app/library/assetHooks'
import { enterBattle } from '@/app/show/battleLink'
import { battleStore, useBattleStore, useShowStore } from '@/app/store'
import { projectForPlayers } from '@/domain'
import { ProgramScreen, ScaledStage } from '@/features/display'
import { Popover } from '@/shared/ui/Popover'

import { Mixer } from '../audio/Mixer'
import { useSetAudio } from '../screen/useSetAudio'
import { LiveEffectsButton } from '../effects/LiveEffects'
import { LiveTexts, QuickTextButton } from './LiveTextControls'
import { KBD, WINDOW_BUTTON } from './windowButton'

/** What the players see now, in a few words. */
function useOnAirStatus(): string {
  const { t } = useTranslation()
  const show = useShowStore((s) => s.show)
  const phase = useBattleStore((s) => s.battle.phase)
  if (show.blackout.on) return t('stage.onAir.blackout')
  if (show.mode === 'scene' && show.live) return show.live.name
  if (show.mode === 'battle') {
    return t(phase === 'ended' ? 'stage.onAir.ended' : 'stage.onAir.battle')
  }
  return t('stage.onAir.nothing')
}

/**
 * While a battle is on (or just ended) and a scene was on air before it, the GM can show
 * either: the battle keeps running behind the scene.
 */
function ProgramSwitch() {
  const { t } = useTranslation()
  const phase = useBattleStore((s) => s.battle.phase)
  const live = useShowStore((s) => s.show.live)
  const mode = useShowStore((s) => s.show.mode)
  const dispatch = useShowStore((s) => s.dispatch)
  // An intro always plays to its end: no going back to the scene before that.
  if (phase === 'preparation' || phase === 'intro' || !live) return null

  const option = (on: boolean, label: string, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`${WINDOW_BUTTON} min-w-0 flex-1 ${
        on ? 'bg-window-frame text-window-mid' : 'bg-black/25 text-window-ink hover:bg-black/40'
      }`}
    >
      <span className="truncate">{label}</span>
    </button>
  )
  return (
    <div role="group" aria-label={t('stage.onAir.show')} className="flex gap-1.5">
      {option(mode === 'scene', live.name, () => dispatch({ type: 'EXIT_BATTLE' }))}
      {option(mode === 'battle', t('stage.onAir.battleShort'), () =>
        dispatch(enterBattle(battleStore.getState().battle)),
      )}
    </div>
  )
}

/** What the players hear now: the track, the video's own sound, or nothing. */
function NowPlaying() {
  const { t } = useTranslation()
  const show = useShowStore((s) => s.show)
  const muted = useBattleStore((s) => s.battle.presentation.audio.muted)
  const track = useAssetMeta((show.audio.intro ?? show.audio.music)?.assetId ?? null)
  const ambient = show.audio.ambient.length
  const videoSound = show.mode === 'scene' && (show.live?.media?.videoAudio ?? false)
  const playing = [
    track?.name,
    ambient > 0 ? t('stage.onAir.ambient', { count: ambient }) : null,
    videoSound ? t('stage.onAir.videoSound') : null,
  ].filter(Boolean)
  // Muted, or blacked out with the music: it is playing, but nobody hears it.
  const quiet = muted || (show.blackout.on && show.blackout.withAudio)

  return (
    <p className="flex min-w-0 items-center gap-1.5 text-xs [text-shadow:none]">
      <Music className="h-3.5 w-3.5 shrink-0 text-window-muted" aria-hidden="true" />
      <span className="sr-only">{t('stage.onAir.music')}:</span>
      <span
        className={`truncate ${playing.length === 0 || quiet ? 'text-window-muted/70' : 'text-window-ink'}`}
      >
        {playing.length > 0 ? playing.join(' · ') : t('stage.onAir.noMusic')}
      </span>
    </p>
  )
}

/** Mute at once, and the mixer. */
function SoundButtons() {
  const { t } = useTranslation()
  const muted = useBattleStore((s) => s.battle.presentation.audio.muted)
  const setAudio = useSetAudio()
  const Speaker = muted ? VolumeX : Volume2
  return (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        aria-pressed={muted}
        aria-label={t('master.liveAudio.mute')}
        title={t('master.liveAudio.muteHint')}
        onClick={() => setAudio({ muted: !muted })}
        className={`${WINDOW_BUTTON} h-8 w-8 px-0! ${
          muted ? 'bg-danger text-on-signal' : 'bg-black/25 text-window-ink hover:bg-black/40'
        }`}
      >
        <Speaker className="h-4 w-4" aria-hidden="true" />
      </button>
      <Popover
        label={t('audio.mixer')}
        title={t('audio.mixerHint')}
        triggerClassName={`${WINDOW_BUTTON} h-8 w-8 px-0! bg-black/25 text-window-ink hover:bg-black/40`}
        panelClassName="w-[min(28rem,calc(100vw-2rem))]"
        trigger={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
      >
        <Mixer />
      </Popover>
    </div>
  )
}

/**
 * The program monitor: exactly what the player screen shows, in the JRPG window, with a rose
 * tally frame. Under it, what acts on the screen as a whole: scene or battle, the quick text,
 * the blackout; last, the texts of the scene on air.
 */
export function OnAirPanel() {
  const { t } = useTranslation()
  const battle = useBattleStore((s) => s.battle)
  const show = useShowStore((s) => s.show)
  const dispatch = useShowStore((s) => s.dispatch)
  const visible = useMemo(() => projectForPlayers(battle), [battle])
  const status = useOnAirStatus()
  const dark = show.blackout.on
  const withAudio = show.blackout.withAudio

  return (
    <section
      aria-labelledby="regia-on-air"
      className="jrpg-window flex h-auto flex-col gap-2.5 px-4 py-3 [--ornament-zoom:var(--ornament-tight)]"
    >
      <header className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id="regia-on-air" className="flex min-w-0 items-baseline gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 translate-y-[-1px] self-center rounded-full bg-tally"
            />
            <span className="shrink-0 text-xs font-bold tracking-wider whitespace-nowrap text-tally-ink uppercase">
              {t('stage.onAir.title')}
            </span>
            <span className="truncate font-display text-sm font-semibold tracking-wide">
              {status}
            </span>
          </h2>
          <NowPlaying />
        </div>
        <SoundButtons />
      </header>
      <div aria-hidden="true" className="pointer-events-none rounded-lg ring-3 ring-tally">
        <ScaledStage>
          <ProgramScreen battle={visible} show={show} />
        </ScaledStage>
      </div>
      <ProgramSwitch />
      <div className="flex gap-1.5">
        <QuickTextButton />
        <LiveEffectsButton />
        <button
          type="button"
          aria-pressed={dark}
          aria-keyshortcuts="B"
          onClick={() => dispatch({ type: 'SET_BLACKOUT', on: !dark })}
          className={`${WINDOW_BUTTON} min-w-0 flex-1 ${
            dark
              ? 'bg-black text-window-strong ring-2 ring-white/70'
              : 'bg-black/25 text-window-ink hover:bg-black/40'
          }`}
        >
          <Moon className="h-4 w-4" aria-hidden="true" />
          {t('stage.onAir.blackout')}
          <kbd className={`ml-auto ${KBD}`} aria-hidden="true">
            B
          </kbd>
        </button>
        <button
          type="button"
          aria-pressed={withAudio}
          aria-label={t('stage.onAir.blackoutAudio')}
          title={t('stage.onAir.blackoutAudioHint')}
          onClick={() => dispatch({ type: 'SET_BLACKOUT', on: dark, withAudio: !withAudio })}
          className={`${WINDOW_BUTTON} w-9 shrink-0 px-0! ${
            withAudio
              ? 'bg-window-frame text-window-mid'
              : 'bg-black/25 text-window-ink hover:bg-black/40'
          }`}
        >
          <Music className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {/* Last: the blackout keeps its place above the fold, the texts have their keys. */}
      <LiveTexts />
    </section>
  )
}
