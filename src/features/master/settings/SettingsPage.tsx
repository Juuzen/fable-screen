import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { useShowDefaults } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { desktopBridge } from '@/app/platform/desktop'
import { MAX_TRANSITION_SECONDS } from '@/domain'

import { SELECT } from '../action/pickers'
import { LibraryBlock } from '../assets/LibraryPage'
import { MonitorPicker } from '../shell/DesktopControls'

/** Crossfade lengths offered as the default, in seconds. */
const TRANSITIONS = [0, 0.5, 1, 1.5, 2, 3, 5, 8, MAX_TRANSITION_SECONDS] as const

/** How scenes crossfade when they say nothing of their own. */
function TransitionDefault() {
  const { t } = useTranslation()
  const id = useId()
  const defaults = useShowDefaults()
  if (!defaults) return null
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-slate-400 uppercase">
        {t('settings.transition')}
      </label>
      <select
        id={id}
        className={`${SELECT} max-w-xs`}
        value={String(defaults.transitionSeconds)}
        onChange={(e) =>
          void library.saveShowDefaults({ ...defaults, transitionSeconds: Number(e.target.value) })
        }
      >
        {TRANSITIONS.map((s) => (
          <option key={s} value={String(s)}>
            {s === 0 ? t('sceneEditor.cut') : t('sceneEditor.seconds', { seconds: s })}
          </option>
        ))}
      </select>
    </div>
  )
}

/** The app's own settings: defaults of the scenes and, in the desktop app, the monitor. */
export function SettingsPage() {
  const { t } = useTranslation()
  const desktop = desktopBridge()
  return (
    <section
      aria-labelledby="settings-title"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12"
    >
      <header className="flex flex-col gap-1">
        <h2
          id="settings-title"
          className="font-display text-3xl font-bold tracking-wide text-white"
        >
          {t('master.nav.settings')}
        </h2>
        <p className="text-sm text-slate-400">{t('settings.intro')}</p>
      </header>
      <LibraryBlock title={t('settings.scenes')} hint={t('settings.scenesHint')}>
        <TransitionDefault />
      </LibraryBlock>
      {desktop && (
        <LibraryBlock title={t('settings.display')} hint={t('settings.displayHint')}>
          <MonitorPicker desktop={desktop} />
        </LibraryBlock>
      )}
    </section>
  )
}
