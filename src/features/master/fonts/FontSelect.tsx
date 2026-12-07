import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { useAssets } from '@/app/library/assetHooks'
import { fontAssetRef, type FontId } from '@/domain'
import { BUILTIN_FONTS } from '@/features/display'

type Props = {
  label: string
  value: FontId
  onChange: (fontId: FontId) => void
  className?: string
}

/** The fonts shipped with the app, then those the GM uploaded to the library. */
export function FontSelect({ label, value, onChange, className = '' }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const uploaded = useAssets('font') ?? []
  const known =
    BUILTIN_FONTS.some((f) => f.id === value) || uploaded.some((a) => fontAssetRef(a.id) === value)

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-slate-400 uppercase">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-md border border-slate-600 bg-slate-950 px-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
      >
        {!known && <option value={value}>{t('texts.font.missing')}</option>}
        <optgroup label={t('texts.font.builtin')}>
          {BUILTIN_FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </optgroup>
        {uploaded.length > 0 && (
          <optgroup label={t('texts.font.uploaded')}>
            {uploaded.map((a) => (
              <option key={a.id} value={fontAssetRef(a.id)}>
                {a.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  )
}
