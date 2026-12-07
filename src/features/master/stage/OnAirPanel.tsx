import { Moon } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useBattleStore, useShowStore } from '@/app/store'
import { projectForPlayers } from '@/domain'
import { ProgramScreen, ScaledStage } from '@/features/display'

const KBD =
  'rounded bg-black/30 px-1.5 py-0.5 font-sans text-xs font-semibold [text-shadow:none] shadow-[inset_0_-1px_0_rgba(255,255,255,0.2)]'

const WINDOW_BUTTON =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-semibold [text-shadow:none] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** What the players see now, in a few words. */
function useOnAirStatus(): string {
  const { t } = useTranslation()
  const show = useShowStore((s) => s.show)
  const phase = useBattleStore((s) => s.battle.phase)
  if (show.blackout.on) return t('stage.onAir.blackout')
  if (show.mode === 'scene' && show.live) return show.live.name
  if (phase === 'active') return t('stage.onAir.battle')
  if (phase === 'ended') return t('stage.onAir.ended')
  return t('stage.onAir.waiting')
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
  if (phase === 'preparation' || !live) return null

  const option = (on: boolean, label: string, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`${WINDOW_BUTTON} min-w-0 flex-1 ${
        on ? 'bg-[#eef1ff] text-[#16226a]' : 'bg-black/25 text-indigo-50 hover:bg-black/40'
      }`}
    >
      <span className="truncate">{label}</span>
    </button>
  )
  return (
    <div role="group" aria-label={t('stage.onAir.show')} className="flex gap-1.5">
      {option(mode === 'scene', live.name, () => dispatch({ type: 'EXIT_BATTLE' }))}
      {option(mode === 'battle', t('stage.onAir.battleShort'), () =>
        dispatch({ type: 'ENTER_BATTLE' }),
      )}
    </div>
  )
}

/**
 * The program monitor: exactly what the player screen shows, in the JRPG window, with a rose
 * tally frame. Under it, what acts on the screen as a whole: the blackout, scene or battle.
 */
export function OnAirPanel() {
  const { t } = useTranslation()
  const battle = useBattleStore((s) => s.battle)
  const show = useShowStore((s) => s.show)
  const dispatch = useShowStore((s) => s.dispatch)
  const visible = useMemo(() => projectForPlayers(battle), [battle])
  const status = useOnAirStatus()
  const dark = show.blackout.on

  return (
    <section
      aria-labelledby="regia-on-air"
      className="jrpg-window flex h-auto flex-col gap-3 px-4 py-3.5"
    >
      <h2 id="regia-on-air" className="flex min-w-0 items-baseline gap-2">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 translate-y-[-1px] self-center rounded-full bg-rose-500"
        />
        <span className="text-xs font-bold tracking-wider text-rose-100 uppercase">
          {t('stage.onAir.title')}
        </span>
        <span className="font-display truncate text-sm font-semibold tracking-wide">{status}</span>
      </h2>
      <div aria-hidden="true" className="pointer-events-none rounded-lg ring-3 ring-rose-500">
        <ScaledStage>
          <ProgramScreen battle={visible} show={show} />
        </ScaledStage>
      </div>
      <ProgramSwitch />
      <button
        type="button"
        aria-pressed={dark}
        aria-keyshortcuts="B"
        onClick={() => dispatch({ type: 'SET_BLACKOUT', on: !dark })}
        className={`${WINDOW_BUTTON} ${
          dark
            ? 'bg-black text-white ring-2 ring-white/70'
            : 'bg-black/25 text-indigo-50 hover:bg-black/40'
        }`}
      >
        <Moon className="h-4 w-4" aria-hidden="true" />
        {t('stage.onAir.blackout')}
        <kbd className={`ml-auto ${KBD}`} aria-hidden="true">
          B
        </kbd>
      </button>
    </section>
  )
}
