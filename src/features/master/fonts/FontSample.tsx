import { useTranslation } from 'react-i18next'

import type { FontId } from '@/domain'
import { useFontFamily } from '@/features/display'

/** A line of text in a font, as it would look over a scene. */
export function FontSample({ fontId, className = '' }: { fontId: FontId; className?: string }) {
  const { t } = useTranslation()
  const font = useFontFamily(fontId)
  return (
    <p
      className={`leading-tight text-ink-strong ${className}`}
      style={{ fontFamily: font.family, fontWeight: font.weight }}
    >
      {t('fonts.sample')}
    </p>
  )
}
