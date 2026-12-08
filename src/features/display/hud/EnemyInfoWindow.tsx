import { useTranslation } from 'react-i18next'

import { areStatsRevealed, isKnockedOut, type Combatant, type Presentation } from '@/domain'

import { ENEMY_GAP, enemyGrid, HUD_MARGIN, HUD_SLOT_WIDTH } from './hudLayout'
import { ResourceGauge } from './ResourceGauge'
import { StateTag } from './StateTag'
import { StatusIcons } from './StatusIcons'

type Props = { enemies: Combatant[]; presentation: Presentation; visible: boolean }

/**
 * Pop-up enemy info, as a vertically centred column on the left (mirroring the party column).
 * Cards stack top to bottom; a large group grows extra columns towards the centre.
 * Every card has the same three fixed rows, so the column stays compact and tidy:
 *   1. name (ellipsis)   2. status icons + Crisis/KO   3. HP / MP (only if revealed)
 */
export function EnemyInfoWindow({ enemies, presentation, visible }: Props) {
  const { t } = useTranslation()
  const { columns, rows } = enemyGrid(enemies.length)

  return (
    <div
      className={`absolute top-1/2 transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none ${
        visible
          ? '-translate-y-1/2 opacity-100'
          : 'pointer-events-none -translate-x-8 -translate-y-1/2 opacity-0'
      }`}
      style={{ left: HUD_MARGIN, zIndex: 1500 }}
    >
      <section
        aria-label={t('display.enemies')}
        aria-hidden={!visible}
        data-visible={visible}
        className="jrpg-window grid h-auto! grid-flow-col px-3! py-3!"
        style={{
          gap: ENEMY_GAP,
          gridTemplateRows: `repeat(${rows}, auto)`,
          gridTemplateColumns: `repeat(${columns}, ${HUD_SLOT_WIDTH}px)`,
        }}
      >
        {enemies.map((e) => {
          const ko = isKnockedOut(e)
          const revealed = areStatsRevealed(presentation, e)
          return (
            <article
              key={e.id}
              data-testid={`enemy-info-${e.id}`}
              className={`flex flex-col gap-1 rounded-lg bg-slate-950/45 px-3 py-1.5 ring-1 ${
                ko ? 'ring-red-500/50' : 'ring-white/20'
              }`}
            >
              <span
                className={`font-display truncate text-lg leading-7 font-semibold ${
                  ko ? 'text-slate-500 line-through' : 'text-white'
                }`}
              >
                {e.name}
              </span>
              <div className="flex h-7 items-center gap-2.5">
                <StatusIcons statuses={e.statuses} size={26} />
                <StateTag combatant={e} size="sm" />
              </div>
              <div className="flex h-5 items-center gap-3">
                {revealed && (
                  <>
                    <ResourceGauge
                      kind="hp"
                      label={t('display.hp')}
                      value={e.hp}
                      max={e.maxHp}
                      layout="inline"
                    />
                    {e.maxMp > 0 && (
                      <ResourceGauge
                        kind="mp"
                        label={t('display.mp')}
                        value={e.mp}
                        max={e.maxMp}
                        layout="inline"
                      />
                    )}
                  </>
                )}
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
