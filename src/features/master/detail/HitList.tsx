import { useTranslation } from 'react-i18next'

import type { Combatant } from '@/domain'
import { NumberField, Toggle } from '@/shared/ui/fields'

import { useActionDraft } from '../action/actionDraft'
import { KindSelect, SELECT, StatusPicker } from '../action/pickers'

const LEGEND = 'text-xs font-medium tracking-wide text-slate-400 uppercase'

/** An ability that strikes several times: who each blow is for, and what it does. */
export function HitList({
  combatants,
  amountHint,
}: {
  combatants: Combatant[]
  amountHint: number | null
}) {
  const { t } = useTranslation()
  const hits = useActionDraft((s) => s.hits)
  const sameAmount = useActionDraft((s) => s.sameAmount)
  const defaults = useActionDraft((s) => s.defaults)
  const setHit = useActionDraft((s) => s.setHit)
  const setSameAmount = useActionDraft((s) => s.setSameAmount)
  const setHitKind = useActionDraft((s) => s.setHitKind)
  const toggleHitStatus = useActionDraft((s) => s.toggleHitStatus)
  const groups = [
    { title: t('master.party'), list: combatants.filter((c) => c.side === 'ally') },
    { title: t('master.enemies'), list: combatants.filter((c) => c.side === 'enemy') },
  ]
  const hint =
    amountHint === null ? t('master.target.noChange') : t('master.action.hintMp', { n: amountHint })

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className={`mb-2 ${LEGEND}`}>{t('master.hits.title', { count: hits.length })}</legend>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <KindSelect
          label={t('master.action.kind')}
          value={defaults.kind}
          onChange={setHitKind}
          hasMp
        />
        <StatusPicker value={defaults.add} onToggle={toggleHitStatus} />
        <div className="pb-2">
          <Toggle
            label={t('master.hits.sameAmount')}
            checked={sameAmount}
            onChange={setSameAmount}
          />
        </div>
      </div>
      <ol className="flex flex-col gap-2">
        {hits.map((hit, i) => (
          <li
            key={i}
            aria-label={t('master.hits.hit', { n: i + 1 })}
            className="flex items-center gap-3 rounded-lg bg-slate-950/60 px-3 py-2 ring-1 ring-slate-800"
          >
            <span className="w-5 text-sm font-semibold text-slate-400 tabular-nums">{i + 1}</span>
            <select
              aria-label={t('master.hits.target', { n: i + 1 })}
              className={`${SELECT} min-w-0 flex-1`}
              value={hit.targetId}
              onChange={(e) => setHit(i, { targetId: e.target.value })}
            >
              <option value="">{t('master.hits.choose')}</option>
              {groups.map(({ title, list }) => (
                <optgroup key={title} label={title}>
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {(!sameAmount || i === 0) && (
              <NumberField
                label={t(sameAmount ? 'master.hits.amountAll' : 'master.hits.amount', { n: i + 1 })}
                hideLabel
                placeholder={hint}
                value={hit.amount}
                onValueChange={(amount) => setHit(i, { amount })}
                className="w-28"
              />
            )}
            {sameAmount && i > 0 && (
              <span className="w-28 px-3 text-slate-400 tabular-nums">
                {hits[0]?.amount || '—'}
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="text-xs text-slate-400">{t('master.hits.hint')}</p>
    </fieldset>
  )
}
