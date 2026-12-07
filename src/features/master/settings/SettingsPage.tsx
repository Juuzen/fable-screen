import { useTranslation } from 'react-i18next'

import { useShowDefaults } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { desktopBridge } from '@/app/platform/desktop'
import type { ShowDefaults } from '@/domain'

import { LibraryBlock } from '../assets/LibraryPage'
import { FADE_CHOICES, TRANSITION_CHOICES } from '../scenes/secondsChoices'
import { SecondsSelect } from '../scenes/SecondsSelect'
import { MonitorPicker } from '../shell/DesktopControls'
import { TransferBlock } from '../transfer/TransferBlock'

type Key = keyof ShowDefaults

/** The timings every scene uses unless it sets its own: the picture's, or the music's. */
function SceneDefaults({ part }: { part: 'picture' | 'music' }) {
  const { t } = useTranslation()
  const defaults = useShowDefaults()
  if (!defaults) return null
  const field = (key: Key, label: string, zeroLabel: string, choices: readonly number[]) => (
    <SecondsSelect
      label={label}
      value={defaults[key]}
      choices={choices}
      zeroLabel={zeroLabel}
      onChange={(seconds) =>
        void library.saveShowDefaults({ ...defaults, [key]: seconds ?? defaults[key] })
      }
    />
  )
  if (part === 'picture') {
    return (
      <div className="max-w-xs">
        {field(
          'transitionSeconds',
          t('settings.transition'),
          t('sceneEditor.cut'),
          TRANSITION_CHOICES,
        )}
      </div>
    )
  }
  return (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
      {field('fadeInSeconds', t('settings.fadeIn'), t('sceneEditor.noFade'), FADE_CHOICES)}
      {field(
        'crossfadeSeconds',
        t('settings.crossfade'),
        t('sceneEditor.noCrossfade'),
        FADE_CHOICES,
      )}
      {field('fadeOutSeconds', t('settings.fadeOut'), t('sceneEditor.noFade'), FADE_CHOICES)}
    </div>
  )
}

/**
 * The app's own settings: defaults of the scenes, backup and transfer of the library and, in
 * the desktop app, the monitor.
 */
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
        <SceneDefaults part="picture" />
      </LibraryBlock>
      <LibraryBlock title={t('settings.music')} hint={t('settings.musicHint')}>
        <SceneDefaults part="music" />
      </LibraryBlock>
      {desktop && (
        <LibraryBlock title={t('settings.display')} hint={t('settings.displayHint')}>
          <MonitorPicker desktop={desktop} />
        </LibraryBlock>
      )}
      <TransferBlock />
    </section>
  )
}
