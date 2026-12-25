import { CloudRain } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useShowStore } from '@/app/store'
import { Popover } from '@/shared/ui/Popover'

import { SaveInScene } from '../stage/SaveInScene'
import { WINDOW_BUTTON } from '../stage/windowButton'
import { EffectsPicker } from './EffectsPicker'

/** The effects over what is on air, changed live. */
export function LiveEffectsButton() {
  const { t } = useTranslation()
  const effects = useShowStore((s) => s.show.effects)
  const dispatch = useShowStore((s) => s.dispatch)
  return (
    <Popover
      label={t('ambience.title')}
      title={t('ambience.live')}
      align="start"
      triggerClassName={`${WINDOW_BUTTON} w-9 px-0! ${
        effects.length > 0
          ? 'bg-window-frame text-window-mid'
          : 'bg-black/25 text-window-ink hover:bg-black/40'
      }`}
      panelClassName="w-[min(28rem,calc(100vw-2rem))]"
      trigger={<CloudRain className="h-4 w-4" aria-hidden="true" />}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">{t('ambience.liveHint')}</p>
        <EffectsPicker
          effects={effects}
          onSet={(effect, opacity) => dispatch({ type: 'SET_EFFECT', effect, opacity })}
        />
        <SaveInScene />
      </div>
    </Popover>
  )
}
