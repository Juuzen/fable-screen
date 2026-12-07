import { useTranslation } from 'react-i18next'

import { formatBytes } from '../assets/uploadAsset'
import type { ExportStatus } from './useFableExport'

/** What happened to the last export, in one line. */
export function ExportStatusLine({ status }: { status: ExportStatus }) {
  const { t } = useTranslation()
  if (status.state === 'saved') {
    return (
      <p role="status" className="text-sm text-emerald-300">
        {t('transfer.exported', { name: status.fileName, size: formatBytes(status.bytes) })}
      </p>
    )
  }
  if (status.state === 'failed') {
    return (
      <p role="alert" className="text-sm text-rose-300">
        {t('transfer.exportFailed')}
      </p>
    )
  }
  return null
}
