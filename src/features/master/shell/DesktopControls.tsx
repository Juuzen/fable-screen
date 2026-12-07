import { Download, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  desktopBridge,
  type DisplayInfo,
  type FableScreenBridge,
  type UpdateStatus,
} from '@/app/platform/desktop'
import { Button } from '@/shared/ui/Button'

import { SELECT } from '../action/pickers'

/** `<select>` can't hold null: "automatic" uses this value. */
const AUTO = ''

/** Monitors and the chosen one, refreshed when the Master regains focus (a monitor may come and go). */
function useMonitors(desktop: FableScreenBridge) {
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [preferred, setPreferred] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    const load = () => {
      void Promise.all([desktop.listDisplays(), desktop.getDisplayPreference()]).then(
        ([list, id]) => {
          if (!active) return
          setDisplays(list)
          setPreferred(id)
        },
      )
    }
    load()
    window.addEventListener('focus', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
    }
  }, [desktop])

  const choose = (id: number | null) => {
    setPreferred(id)
    void desktop.setDisplayPreference(id)
  }
  return { displays, preferred, choose }
}

/**
 * Which monitor gets the player screen (Settings). Only in the desktop app; with a single
 * monitor there is nothing to choose, and it says so.
 */
export function MonitorPicker({ desktop }: { desktop: FableScreenBridge }) {
  const { t } = useTranslation()
  const { displays, preferred, choose } = useMonitors(desktop)
  if (displays.length < 2) {
    return <p className="text-sm text-slate-300">{t('master.desktop.singleMonitor')}</p>
  }

  return (
    <select
      aria-label={t('master.desktop.monitor')}
      title={t('master.desktop.monitor')}
      className={`${SELECT} w-auto max-w-md`}
      value={preferred === null ? AUTO : String(preferred)}
      onChange={(e) => choose(e.target.value === AUTO ? null : Number(e.target.value))}
    >
      <option value={AUTO}>{t('master.desktop.monitorAuto')}</option>
      {displays.map((d) => (
        <option key={d.id} value={String(d.id)}>
          {`${d.label} · ${d.width}×${d.height}`}
          {d.primary ? ` (${t('master.desktop.primary')})` : ''}
        </option>
      ))}
    </select>
  )
}

function useUpdateStatus(desktop: FableScreenBridge): UpdateStatus {
  const [status, setStatus] = useState<UpdateStatus>({ state: 'idle' })
  useEffect(() => {
    let active = true
    void desktop.getUpdateStatus().then((s) => active && setStatus(s))
    const unsubscribe = desktop.onUpdateStatus(setStatus)
    return () => {
      active = false
      unsubscribe()
    }
  }, [desktop])
  return status
}

/**
 * A downloaded update waits for the GM: it never restarts the app by itself, so a session is
 * never interrupted. Only the download and "ready" steps are shown.
 */
function UpdateNotice({ desktop }: { desktop: FableScreenBridge }) {
  const { t } = useTranslation()
  const status = useUpdateStatus(desktop)

  if (status.state === 'downloading') {
    return (
      <span role="status" className="inline-flex items-center gap-1.5 text-sm text-slate-400">
        <Download className="h-4 w-4" aria-hidden="true" />
        {t('master.desktop.update.downloading', { percent: status.percent })}
      </span>
    )
  }
  if (status.state !== 'ready') return null
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-slate-200">
      {t('master.desktop.update.ready', { version: status.version })}
      <Button
        size="sm"
        title={t('master.desktop.update.installHint')}
        onClick={() => void desktop.installUpdate()}
      >
        <RotateCw className="h-4 w-4" aria-hidden="true" />
        {t('master.desktop.update.install')}
      </Button>
    </span>
  )
}

/** The update notice of the desktop app; nothing in the browser. The monitor is in Settings. */
export function DesktopControls() {
  const desktop = desktopBridge()
  if (!desktop) return null
  return <UpdateNotice desktop={desktop} />
}
