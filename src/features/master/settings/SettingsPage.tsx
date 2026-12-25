import { useTranslation } from 'react-i18next'

import { useShowDefaults } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { desktopBridge } from '@/app/platform/desktop'
import type { HeadingLook } from '@/domain'

import { LibraryBlock } from '../assets/LibraryPage'
import { HeadingStyleFields, PlaceGrid } from '../scenes/heading/HeadingFields'
import { FADE_CHOICES, PICTURE_FADE_CHOICES } from '../scenes/secondsChoices'
import { SecondsSelect } from '../scenes/SecondsSelect'
import { TransitionSelect } from '../scenes/TransitionSelect'
import { MonitorPicker } from '../shell/DesktopControls'
import { TransferBlock } from '../transfer/TransferBlock'
import { AppearanceBlock } from './AppearanceBlock'
import { LicenseBlock } from './LicenseBlock'

type Key = 'fadeSeconds' | 'musicFadeSeconds'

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
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        {field('fadeSeconds', t('settings.transition'), t('sceneEditor.cut'), PICTURE_FADE_CHOICES)}
        <TransitionSelect
          label={t('ambience.transition')}
          value={defaults.transition ?? 'none'}
          onChange={(choice) =>
            void library.saveShowDefaults({
              ...defaults,
              transition: choice === 'none' ? null : choice,
            })
          }
        />
      </div>
    )
  }
  return (
    <div className="max-w-xs">
      {field('musicFadeSeconds', t('settings.musicFade'), t('sceneEditor.noFade'), FADE_CHOICES)}
    </div>
  )
}

/** Where and how titles show, unless their scene says otherwise. */
function HeadingDefaults() {
  const { t } = useTranslation()
  const defaults = useShowDefaults()
  if (!defaults) return null
  const { heading } = defaults
  const set = (changes: Partial<HeadingLook>) =>
    void library.saveShowDefaults({ ...defaults, heading: { ...heading, ...changes } })
  return (
    <div className="flex flex-col gap-5">
      <HeadingStyleFields value={heading} onChange={set} />
      <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
        <PlaceGrid value={heading.place} onChange={(place) => set({ place })} />
        <SecondsSelect
          label={t('heading.fade')}
          value={heading.fadeSeconds}
          choices={PICTURE_FADE_CHOICES}
          zeroLabel={t('heading.noFade')}
          onChange={(seconds) => set({ fadeSeconds: seconds ?? heading.fadeSeconds })}
          className="w-56"
        />
      </div>
    </div>
  )
}

/**
 * The app's own settings: its look, defaults of the scenes, backup and transfer of the library, in the
 * desktop app the monitor, and the notices about the app.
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
          className="font-heading text-3xl font-bold tracking-wide text-ink-strong"
        >
          {t('master.nav.settings')}
        </h2>
        <p className="text-sm text-muted">{t('settings.intro')}</p>
      </header>
      <AppearanceBlock />
      <LibraryBlock title={t('settings.scenes')} hint={t('settings.scenesHint')}>
        <SceneDefaults part="picture" />
      </LibraryBlock>
      <LibraryBlock title={t('heading.settings')} hint={t('heading.settingsHint')}>
        <HeadingDefaults />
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
      <LicenseBlock />
    </section>
  )
}
