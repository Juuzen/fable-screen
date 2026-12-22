import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { useCustomEffects } from '@/app/library/assetHooks'

import { sectionPath } from '../shell/sections'
import { EffectEditor } from './EffectEditor'

/** One effect of the Studio, on its own page. */
export function EffectEditorPage() {
  const { t } = useTranslation()
  const { effectId } = useParams()
  const effects = useCustomEffects()
  if (!effects) return null
  const effect = effects.find((e) => e.id === effectId)
  if (effect) return <EffectEditor key={effect.id} saved={effect} />
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-slate-300">{t('studio.missing')}</p>
      <Link to={sectionPath('effects')} className="text-indigo-300 underline underline-offset-4">
        {t('studio.back')}
      </Link>
    </div>
  )
}
