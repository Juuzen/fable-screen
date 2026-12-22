import { Swords } from 'lucide-react'
import { useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useAreas, useEncounters } from '@/app/library/hooks'
import type { Area, Encounter } from '@/domain'
import { TextField } from '@/shared/ui/fields'
import { Popover } from '@/shared/ui/Popover'

import { sectionPath } from '../shell/sections'
import { useRegia } from './regiaStore'

const enemyCount = (e: Encounter) => e.enemies.reduce((sum, enemy) => sum + enemy.count, 0)

type ListProps = { encounters: Encounter[]; areas: Area[]; close: () => void }

function EncounterList({ encounters, areas, close }: ListProps) {
  const { t } = useTranslation()
  const press = useRegia((s) => s.press)
  const [query, setQuery] = useState('')
  const areaName = new Map(areas.map((a) => [a.id, a.name]))
  const wanted = query.trim().toLocaleLowerCase()
  const found = encounters.filter((e) => e.name.toLocaleLowerCase().includes(wanted))
  // Prepares it at once: the field fills up while the scene stays on air.
  const pick = (encounter: Encounter) => {
    press(encounter.id)
    close()
  }

  if (encounters.length === 0) {
    return (
      <p className="text-sm text-slate-300">
        {t('encounters.none')}{' '}
        <Link to={sectionPath('encounters')} className="text-indigo-300 hover:underline">
          {t('encounters.goCreate')}
        </Link>
      </p>
    )
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (found[0]) pick(found[0])
      }}
    >
      <TextField
        label={t('encounters.search')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="-mx-1 flex max-h-72 flex-col gap-0.5 overflow-y-auto px-1">
        {found.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => pick(e)}
              className="flex w-full flex-col rounded-md px-3 py-2 text-left transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              <span className="truncate text-sm font-semibold text-slate-100">{e.name}</span>
              <span className="truncate text-xs text-slate-400 tabular-nums">
                {[
                  e.areaId ? areaName.get(e.areaId) : null,
                  t('scenes.summary', { party: e.partyUnitIds.length, enemies: enemyCount(e) }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="text-sm text-slate-400">{t('encounters.noMatch')}</p>}
    </form>
  )
}

/**
 * Any encounter from wherever the GM is in the scenes, whatever its area: open (or press I),
 * pick, and it is prepared. Enter takes the first match.
 */
export function EncounterPicker({ ref }: { ref: RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation()
  // Read here, not in the panel: when it opens the search field is there to take the focus.
  const areas = useAreas() ?? []
  const encounters = useEncounters() ?? []
  return (
    <div ref={ref}>
      <Popover
        label={t('encounters.recall')}
        title={t('encounters.recallHint')}
        triggerClassName="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-slate-800 px-3 text-sm font-medium text-slate-100 ring-1 ring-slate-600 transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
        trigger={
          <>
            <Swords className="h-4 w-4" aria-hidden="true" />
            {t('encounters.recall')}
          </>
        }
      >
        {(close) => <EncounterList encounters={encounters} areas={areas} close={close} />}
      </Popover>
    </div>
  )
}
