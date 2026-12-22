import { Layers, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { useCustomEffects } from '@/app/library/assetHooks'
import { library } from '@/app/library/library'
import { EFFECT_TYPES, type EffectType, type StudioEffect } from '@/effects'
import { Button } from '@/shared/ui/Button'
import { Menu } from '@/shared/ui/Menu'

import { effectPath } from '../shell/sections'
import { newEffect } from './studioModel'

/** Every effect the GM made, by type; each opens in the Studio. */
export function EffectsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const effects = useCustomEffects()
  const [type, setType] = useState<EffectType | null>(null)
  if (!effects) return null

  const create = async () => {
    const effect = await library.saveEffect(newEffect(crypto.randomUUID(), t('studio.new')))
    void navigate(effectPath(effect.id))
  }
  // Only the types in use: the others would show nothing.
  const types = EFFECT_TYPES.filter((id) => effects.some((e) => e.type === id))
  const wanted = type && types.includes(type) ? type : null
  const shown = wanted ? effects.filter((e) => e.type === wanted) : effects

  return (
    <section
      aria-labelledby="effects-title"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2
            id="effects-title"
            className="font-display text-3xl font-bold tracking-wide text-white"
          >
            {t('studio.title')}
          </h2>
          <p className="max-w-prose text-sm text-slate-400">{t('studio.intro')}</p>
        </div>
        <Button variant="primary" onClick={() => void create()}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('studio.new')}
        </Button>
      </header>
      {types.length > 0 && (
        <div role="group" aria-label={t('studio.filter')} className="flex flex-wrap gap-1.5">
          {[null, ...types].map((id) => (
            <Button
              key={id ?? 'all'}
              size="sm"
              aria-pressed={wanted === id}
              className={wanted === id ? 'bg-indigo-500/25! ring-indigo-400!' : ''}
              onClick={() => setType(id)}
            >
              {id ? t(`elements.${id}`) : t('studio.all')}
            </Button>
          ))}
        </div>
      )}
      {effects.length === 0 ? (
        <p className="max-w-prose rounded-lg border border-dashed border-slate-700 px-5 py-8 text-sm text-slate-300">
          {t('studio.empty')}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-800">
          {shown.map((effect) => (
            <EffectRow key={effect.id} effect={effect} />
          ))}
        </ul>
      )}
    </section>
  )
}

function EffectRow({ effect }: { effect: StudioEffect }) {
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
        <span className="flex items-center gap-2 text-sm text-slate-400">
          {effect.type ? t(`elements.${effect.type}`) : t('studio.noType')}
          {effect.multiple && (
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {t('studio.multipleBadge')}
            </span>
          )}
        </span>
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
            { label: t('studio.delete'), danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
      )}
    </li>
  )
}
