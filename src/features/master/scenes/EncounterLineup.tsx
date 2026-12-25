import { Minus, Plus, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { MAX_ENEMY_COPIES, type SceneEnemy, type Unit } from '@/domain'
import { GameTerm } from '@/features/display'
import { Button } from '@/shared/ui/Button'

/** Which party members take the field. */
export function PartyPicker({
  party,
  selected,
  onChange,
}: {
  party: Unit[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const { t } = useTranslation()
  if (party.length === 0) return <p className="text-sm text-muted">{t('scenes.party.none')}</p>
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm text-muted">{t('scenes.party.hint')}</legend>
      <div className="flex flex-wrap gap-2">
        {party.map((unit) => {
          const on = selected.includes(unit.id)
          return (
            <label
              key={unit.id}
              className={`flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 ring-1 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-focus ${
                on ? 'bg-command/20 ring-accent/70' : 'ring-edge hover:bg-raised/70'
              }`}
            >
              <input
                type="checkbox"
                className="h-4 w-4 accent-accent"
                checked={on}
                onChange={() =>
                  onChange(on ? selected.filter((id) => id !== unit.id) : [...selected, unit.id])
                }
              />
              <span className="font-display font-semibold tracking-wide text-ink">{unit.name}</span>
              <span className="text-sm text-muted tabular-nums">
                <GameTerm id="hp">
                  {t('display.hp')} {unit.hp}/{unit.maxHp}
                </GameTerm>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** One enemy sheet of the encounter, with how many copies of it. */
export function EnemyRow({
  row,
  unit,
  onChange,
  onRemove,
}: {
  row: SceneEnemy
  unit: Unit | undefined
  onChange: (count: number) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const name = unit?.name ?? t('scenes.enemies.missing')
  return (
    <li className="card flex items-center gap-3 rounded-md px-3 py-2">
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate font-display font-semibold tracking-wide ${
            unit ? 'text-ink' : 'text-danger-ink'
          }`}
        >
          {name}
        </span>
        {unit && (
          <span className="text-sm text-muted tabular-nums">
            <GameTerm id="hp">
              {t('display.hp')} {unit.maxHp}
            </GameTerm>
            {unit.tag && ` · ${unit.tag}`}
          </span>
        )}
      </span>
      <div
        className="flex items-center gap-1"
        role="group"
        aria-label={t('scenes.enemies.count', { name })}
      >
        <Button
          size="sm"
          variant="ghost"
          aria-label={t('scenes.enemies.less', { name })}
          disabled={row.count <= 1}
          onClick={() => onChange(row.count - 1)}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </Button>
        <span
          className="w-8 text-center text-lg font-semibold text-ink tabular-nums"
          aria-live="polite"
        >
          ×{row.count}
        </span>
        <Button
          size="sm"
          variant="ghost"
          aria-label={t('scenes.enemies.more', { name })}
          disabled={row.count >= MAX_ENEMY_COPIES}
          onClick={() => onChange(row.count + 1)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      <Button
        size="sm"
        variant="ghost"
        aria-label={t('scenes.enemies.remove', { name })}
        onClick={onRemove}
        className="hover:text-danger-ink"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </li>
  )
}
