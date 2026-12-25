import { Layers, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { useCustomEffects } from '@/app/library/assetHooks'
import { library } from '@/app/library/library'
import {
  EFFECT_TYPES,
  newEffect,
  READY_EFFECTS,
  type EffectType,
  type StudioEffect,
} from '@/effects'
import { GameTerm } from '@/features/display'
import { Button } from '@/shared/ui/Button'
import { Menu } from '@/shared/ui/Menu'

import { effectPath } from '../shell/sections'
import { ExportStatusLine } from '../transfer/ExportStatusLine'
import { useLeafExport } from '../transfer/useLeafExport'

const HEADING = 'font-heading text-lg font-semibold tracking-wide text-slate-100'

/** The GM's effects and the ready ones, by type; each opens in the Studio. */
export function EffectsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const effects = useCustomEffects()
  const { status, run } = useLeafExport()
  const [type, setType] = useState<EffectType | null>(null)
  if (!effects) return null

  /** Saves a new effect and goes to work on it. */
  const open = async (effect: StudioEffect) => {
    await library.saveEffect(effect)
    void navigate(effectPath(effect.id))
  }
  const ofType = (e: StudioEffect) => type === null || e.type === type
  const own = effects.filter(ofType)

  return (
    <section
      aria-labelledby="effects-title"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2
            id="effects-title"
            className="font-heading text-3xl font-bold tracking-wide text-white"
          >
            {t('studio.title')}
          </h2>
          <p className="max-w-prose text-sm text-slate-400">{t('studio.intro')}</p>
        </div>
        <Button
          variant="primary"
          onClick={() => void open(newEffect(crypto.randomUUID(), t('studio.new')))}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('studio.new')}
        </Button>
      </header>
      <div role="group" aria-label={t('studio.filter')} className="flex flex-wrap gap-1.5">
        {[null, ...EFFECT_TYPES].map((id) => (
          <Button
            key={id ?? 'all'}
            size="sm"
            aria-pressed={type === id}
            className={type === id ? 'bg-indigo-500/25! ring-indigo-400!' : ''}
            onClick={() => setType(id)}
          >
            {id ? <GameTerm id={id}>{t(`elements.${id}`)}</GameTerm> : t('studio.all')}
          </Button>
        ))}
      </div>

      <section aria-labelledby="own-effects" className="flex flex-col gap-2">
        <h3 id="own-effects" className={HEADING}>
          {t('studio.mine')}
        </h3>
        {own.length === 0 ? (
          <p className="max-w-prose rounded-lg border border-dashed border-slate-700 px-5 py-6 text-sm text-slate-300">
            {t(effects.length === 0 ? 'studio.empty' : 'studio.noMatch')}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-800">
            {own.map((effect) => (
              <EffectRow
                key={effect.id}
                effect={effect}
                onExport={() => void run({ kind: 'effects', effectIds: [effect.id] })}
              />
            ))}
          </ul>
        )}
        <ExportStatusLine status={status} />
        <p className="text-xs text-slate-400">{t('studio.importHint')}</p>
      </section>

      <section aria-labelledby="ready-effects" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="ready-effects" className={HEADING}>
            {t('studio.ready')}
          </h3>
          <p className="max-w-prose text-sm text-slate-400">{t('studio.readyHint')}</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {READY_EFFECTS.filter(ofType).map((effect) => {
            const name = t(`readyEffects.${effect.id}`)
            return (
              <li
                key={effect.id}
                className="flex items-center gap-3 rounded-lg bg-slate-900/60 px-4 py-2 ring-1 ring-slate-800"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-slate-100">{name}</span>
                  <TypeLine effect={effect} />
                </div>
                <Button
                  size="sm"
                  aria-label={t('studio.customizeName', { name })}
                  onClick={() => void open({ ...effect, id: crypto.randomUUID(), name })}
                >
                  {t('studio.customize')}
                </Button>
              </li>
            )
          })}
        </ul>
      </section>
    </section>
  )
}

function TypeLine({ effect }: { effect: StudioEffect }) {
  const { t } = useTranslation()
  return (
    <span className="flex items-center gap-2 text-sm text-slate-400">
      {effect.type ? (
        <GameTerm id={effect.type}>{t(`elements.${effect.type}`)}</GameTerm>
      ) : (
        t('studio.noType')
      )}
      {effect.multiple && (
        <span className="inline-flex items-center gap-1 text-sky-300">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          {t('studio.multipleBadge')}
        </span>
      )}
    </span>
  )
}

function EffectRow({ effect, onExport }: { effect: StudioEffect; onExport: () => void }) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState(false)
  const duplicate = () =>
    library.saveEffect({
      ...effect,
      id: crypto.randomUUID(),
      name: t('studio.copyOf', { name: effect.name }).slice(0, 40),
    })
  return (
    <li aria-label={effect.name} className="flex flex-wrap items-center gap-4 py-3">
      <Sparkles className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to={effectPath(effect.id)}
          className="font-display truncate text-lg font-semibold tracking-wide text-slate-50 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
        >
          {effect.name}
        </Link>
        <TypeLine effect={effect} />
      </div>
      {deleting ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-400">{t('studio.deleteHint')}</span>
          <Button size="sm" variant="danger" onClick={() => void library.deleteEffect(effect.id)}>
            {t('studio.deleteConfirm', { name: effect.name })}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(false)}>
            {t('studio.cancel')}
          </Button>
        </div>
      ) : (
        <Menu
          label={t('studio.actions', { name: effect.name })}
          items={[
            { label: t('studio.duplicate'), onSelect: () => void duplicate() },
            { label: t('studio.export'), onSelect: onExport },
            { label: t('studio.delete'), danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
      )}
    </li>
  )
}
