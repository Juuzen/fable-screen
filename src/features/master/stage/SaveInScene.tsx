import { Save } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { saveLiveScene } from '@/app/show/saveLiveScene'
import { useShowStore } from '@/app/store'
import type { ShowState } from '@/domain'
import { Button } from '@/shared/ui/Button'

/**
 * Writes the sound and the effects of the moment into the scene on air; they are gone at the
 * next scene otherwise.
 */
export function SaveInScene() {
  const { t } = useTranslation()
  const show = useShowStore((s) => s.show)
  const [saved, setSaved] = useState<ShowState | null>(null)
  if (show.mode !== 'scene' || !show.live) return null
  return (
    <div className="flex flex-col gap-1.5 border-t border-slate-800 pt-3">
      <Button
        size="sm"
        className="self-start"
        onClick={() => void saveLiveScene().then(() => setSaved(show))}
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        {t('audio.save')}
      </Button>
      <p role="status" className="text-xs text-slate-400">
        {saved?.audio === show.audio && saved.effects === show.effects
          ? t('audio.saved')
          : t('audio.saveHint')}
      </p>
    </div>
  )
}
