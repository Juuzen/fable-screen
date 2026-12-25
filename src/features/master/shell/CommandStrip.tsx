import { MonitorCheck, MonitorOff, MonitorUp, PictureInPicture2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMatch } from 'react-router'

import { isDesktop } from '@/app/platform/desktop'
import { openPlayerScreen } from '@/app/platform/displayWindow'
import { Button } from '@/shared/ui/Button'

import { ErrorBanner } from '../controls/ErrorBanner'
import { usePreviewWindow } from '../preview/previewWindowStore'
import { BattlePhaseControls } from './BattlePhaseControls'
import { DesktopControls } from './DesktopControls'
import { ShortcutHelp } from './ShortcutHelp'

/** Shows or hides the floating player-screen preview. */
function PreviewToggle() {
  const { t } = useTranslation()
  const open = usePreviewWindow((s) => s.open)
  const toggle = usePreviewWindow((s) => s.toggle)
  // The Regia shows the player screen in its own monitor.
  if (useMatch('/master/stage')) return null
  return (
    <Button aria-pressed={open} onClick={toggle} title={t('master.preview.toggleHint')}>
      <PictureInPicture2 className="h-4 w-4" aria-hidden="true" />
      {t('master.preview.toggle')}
    </Button>
  )
}

/**
 * Connection to the player screen, read at a glance: a tinted pill with an icon, a status dot
 * and plain text. Disconnected is the state the GM must notice, so it also offers the fix.
 */
function DisplayConnection({ displays }: { displays: number }) {
  const { t } = useTranslation()
  const connected = displays > 0
  const [wasConnected, setWasConnected] = useState(connected)
  const [popupBlocked, setPopupBlocked] = useState(false)
  if (connected && !wasConnected) setWasConnected(true)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span
        role="status"
        data-testid="display-connection"
        data-connected={connected}
        className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap ring-1 ${
          connected
            ? 'bg-success-soft/70 text-success-text ring-success-hover/70'
            : 'bg-danger-soft/70 text-danger-text ring-danger-hover/80'
        }`}
      >
        {connected ? (
          <MonitorCheck className="h-5 w-5 text-success-focus" aria-hidden="true" />
        ) : (
          <MonitorOff className="h-5 w-5 text-danger-focus" aria-hidden="true" />
        )}
        {t(connected ? 'master.connected' : 'master.notConnected')}
      </span>
      {!connected && (
        <Button
          variant="secondary"
          title={t(isDesktop() ? 'master.openDisplayHintDesktop' : 'master.openDisplayHint')}
          onClick={() => void openPlayerScreen().then((opened) => setPopupBlocked(!opened))}
        >
          <MonitorUp className="h-4 w-4" aria-hidden="true" />
          {t(wasConnected ? 'master.strip.reopen' : 'master.openDisplay')}
        </Button>
      )}
      {popupBlocked && !connected && (
        <p role="alert" className="text-sm text-danger-ink">
          {t('master.popupBlocked')}
        </p>
      )}
    </div>
  )
}

/**
 * Persistent bar above every section: the player-screen link on the left, undo and the
 * battle phase transition on the right. Everything the GM may need mid-fight, whatever page is open.
 */
export function CommandStrip({ displays }: { displays: number }) {
  const { t } = useTranslation()
  return (
    <header
      aria-label={t('master.strip.label')}
      className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur"
    >
      <div className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <DisplayConnection displays={displays} />
        <DesktopControls />
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <PreviewToggle />
          <BattlePhaseControls />
          <ShortcutHelp />
        </div>
      </div>
      <div className="px-6 pb-3 empty:hidden">
        <ErrorBanner />
      </div>
    </header>
  )
}
