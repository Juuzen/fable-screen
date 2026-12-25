import { useState } from 'react'

import { exportLibrary, type ExportScope } from '@/app/library/transfer/exportLibrary'
import { saveLeafFile } from '@/app/platform/saveFile'

export type ExportStatus =
  | { state: 'idle' }
  | { state: 'busy' }
  | { state: 'saved'; fileName: string; bytes: number }
  | { state: 'failed' }

/** Packs part of the library and hands the file to the GM, saying how it went. */
export function useLeafExport() {
  const [status, setStatus] = useState<ExportStatus>({ state: 'idle' })
  const run = async (scope: ExportScope) => {
    setStatus({ state: 'busy' })
    try {
      const { bytes, fileName } = await exportLibrary(scope)
      const saved = await saveLeafFile(fileName, bytes)
      setStatus(saved ? { state: 'saved', fileName, bytes: bytes.byteLength } : { state: 'idle' })
    } catch (error) {
      console.error('Export failed', error)
      setStatus({ state: 'failed' })
    }
  }
  return { status, run }
}
