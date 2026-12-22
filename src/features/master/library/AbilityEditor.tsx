import { Trash2 } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { ELEMENTS, MAX_ITERATIONS, MIN_ITERATIONS, toggleStatusIn, type Element } from '@/domain'
import { Button } from '@/shared/ui/Button'
import { NumberField, Slider, TextField, Toggle } from '@/shared/ui/fields'

import { effectTypeOf } from '../action/effectName'
import { EffectSelect, KindPicker, SELECT, StatusPicker } from '../action/pickers'
import { AssetPicker } from '../assets/AssetPicker'
import type { AbilityDraft } from './unitDraft'

type Props = {
  ability: AbilityDraft
  index: number
  invalid: boolean
  onChange: (next: AbilityDraft) => void
  onRemove: () => void
}

/** One saved ability. MP cost and amount are reminders, shown later as field hints. */
export function AbilityEditor({ ability, index, invalid, onChange, onRemove }: Props) {
  const { t } = useTranslation()
  const elementId = useId()
  const set = (changes: Partial<AbilityDraft>) => onChange({ ...ability, ...changes })
  const label = ability.name.trim() || t('library.ability.label', { n: index + 1 })

  return (
    <li
      aria-label={label}
      className={`flex flex-col gap-4 rounded-lg border bg-slate-950/60 p-4 ${
        invalid ? 'border-rose-700' : 'border-slate-800'
      }`}
    >
      <div className="flex items-end gap-3">
        <TextField
          label={t('library.ability.name')}
          value={ability.name}
          maxLength={60}
          onChange={(e) => set({ name: e.target.value })}
          aria-invalid={ability.name.trim() === '' || undefined}
          className="min-w-0 flex-1"
        />
        <Button
          variant="ghost"
          aria-label={`${t('library.ability.remove')}: ${label}`}
          onClick={onRemove}
          className="hover:text-rose-300"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_7rem]">
        <EffectSelect
          value={ability.effect}
          onChange={(effect) => set({ effect })}
          suggested={effectTypeOf(ability)}
          multiple={ability.iterations !== null}
        />
        <NumberField
          label={t('library.ability.mpCostHint')}
          value={ability.mpCostHint}
          onValueChange={(mpCostHint) => set({ mpCostHint })}
        />
        <NumberField
          label={t('library.ability.amountHint')}
          value={ability.amountHint}
          onValueChange={(amountHint) => set({ amountHint })}
        />
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="flex w-52 flex-col gap-1">
          <label
            htmlFor={elementId}
            className="text-xs font-medium tracking-wide text-slate-400 uppercase"
          >
            {t('library.ability.element')}
          </label>
          <select
            id={elementId}
            className={SELECT}
            value={ability.element ?? ''}
            onChange={(e) => set({ element: (e.target.value || null) as Element | null })}
          >
            <option value="">{t('elements.none')}</option>
            {ELEMENTS.map((element) => (
              <option key={element} value={element}>
                {t(`elements.${element}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-h-10 items-center gap-4">
          <Toggle
            label={t('library.ability.multiple')}
            description={t('library.ability.multipleHint')}
            checked={ability.iterations !== null}
            onChange={(on) => set({ iterations: on ? 3 : null })}
          />
          {ability.iterations !== null && (
            <Slider
              label={t('library.ability.iterations')}
              min={MIN_ITERATIONS}
              max={MAX_ITERATIONS}
              value={ability.iterations}
              onChange={(iterations) => set({ iterations })}
              className="w-36"
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <KindPicker value={ability.kind} onChange={(kind) => set({ kind })} allowNone />
        <StatusPicker
          value={ability.statuses}
          onToggle={(status) => set({ statuses: toggleStatusIn(ability.statuses, status) })}
        />
      </div>

      <AssetPicker
        role="sfx"
        size="sm"
        label={t('library.ability.sound')}
        value={ability.soundAssetId}
        onChange={(soundAssetId) => set({ soundAssetId })}
      />

      {invalid && ability.name.trim() === '' && (
        <p className="text-xs text-rose-300">{t('library.errors.abilityName')}</p>
      )}
    </li>
  )
}
