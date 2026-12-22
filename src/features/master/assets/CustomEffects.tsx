import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useCustomEffects } from '@/app/library/assetHooks'
import { library } from '@/app/library/library'
import { simpleEffect, type StudioEffect } from '@/effects'
import { Button } from '@/shared/ui/Button'
import { TextField } from '@/shared/ui/fields'

import { SaveIndicator } from '../library/SaveIndicator'
import { useAutosave } from '../library/useAutosave'
import { AssetPicker } from './AssetPicker'

/** Used when the browser could not read a video's length. */
const FALLBACK_DURATION_MS = 1000

function DeleteEffect({ effect }: { effect: StudioEffect }) {
  const { t } = useTranslation()
  const [armed, setArmed] = useState(false)
  if (!armed) {
    return (
      <Button variant="ghost" onClick={() => setArmed(true)} className="hover:text-rose-300">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t('master.customEffect.delete')}
      </Button>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="danger" onClick={() => void library.deleteEffect(effect.id)}>
        {t('master.customEffect.deleteConfirm', { name: effect.name })}
      </Button>
      <Button variant="ghost" onClick={() => setArmed(false)}>
        {t('assets.deleteCancel')}
      </Button>
      <p className="w-full text-xs text-slate-400">{t('master.customEffect.deleteHint')}</p>
    </div>
  )
}

function CustomEffectCard({ effect }: { effect: StudioEffect }) {
  const { t } = useTranslation()
  const [name, setName] = useState(effect.name)
  const trimmed = name.trim()
  const status = useAutosave(trimmed ? { ...effect, name: trimmed } : null, library.saveEffect)
  return (
    <li
      aria-label={t('master.customEffect.label', { name: effect.name })}
      className="flex flex-wrap items-end gap-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4"
    >
      <TextField
        label={t('master.customEffect.name')}
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        className="min-w-56 flex-1"
      />
      <SaveIndicator status={status} />
      <DeleteEffect effect={effect} />
    </li>
  )
}

/** A new effect starts from a video: picking or uploading one creates it. */
function NewEffect() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <Button className="self-start" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('master.customEffect.add')}
      </Button>
    )
  }
  const create = async (videoAssetId: string | null) => {
    if (!videoAssetId) return
    const meta = await library.getAsset(videoAssetId)
    const name = (meta?.name ?? t('master.customEffect.newName')).slice(0, 40)
    const durationMs = Math.min(Math.max(meta?.durationMs ?? FALLBACK_DURATION_MS, 100), 15_000)
    await library.saveEffect(
      simpleEffect(crypto.randomUUID(), name, `video:${videoAssetId}`, {
        durationMs: Math.round(durationMs),
        impactAt: 0.5,
      }),
    )
    setOpen(false)
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-dashed border-slate-700 p-4">
      <AssetPicker
        role="effect"
        label={t('master.customEffect.video')}
        value={null}
        onChange={(id) => void create(id)}
      />
      <Button variant="ghost" className="self-start" onClick={() => setOpen(false)}>
        {t('assets.deleteCancel')}
      </Button>
    </div>
  )
}

/** The GM's effects, offered next to the built-in ones in abilities and actions. */
export function CustomEffects() {
  const { t } = useTranslation()
  const effects = useCustomEffects()
  if (!effects) return null
  return (
    <div className="flex flex-col gap-4">
      {effects.length === 0 ? (
        <p className="text-sm text-slate-400">{t('master.customEffect.none')}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {effects.map((effect) => (
            <CustomEffectCard key={effect.id} effect={effect} />
          ))}
        </ul>
      )}
      <NewEffect />
    </div>
  )
}
