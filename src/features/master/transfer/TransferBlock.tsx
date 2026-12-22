import type { TFunction } from 'i18next'
import { Download, FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { FableFileError, unpackFable, type FableContents } from '@/app/library/transfer/fableFile'
import { importFable, previewImport, type ImportResult } from '@/app/library/transfer/importLibrary'
import { Button } from '@/shared/ui/Button'
import { Toggle } from '@/shared/ui/fields'

import { LibraryBlock } from '../assets/LibraryPage'
import { formatBytes } from '../assets/uploadAsset'
import { sectionPath } from '../shell/sections'
import { useRegia } from '../stage/regiaStore'
import { ExportStatusLine } from './ExportStatusLine'
import { useFableExport } from './useFableExport'

type Picked = { fileName: string; contents: FableContents }
type ImportState =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'review'; picked: Picked }
  | { state: 'importing'; picked: Picked }
  | { state: 'done'; result: ImportResult }
  | { state: 'refused'; problem: FableFileError['problem'] | 'unknown' }

/** What a file holds, before the GM says yes. */
function Review({
  picked,
  busy,
  onImport,
  onCancel,
}: {
  picked: Picked
  busy: boolean
  onImport: (settings: boolean) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [settings, setSettings] = useState(false)
  const preview = previewImport(picked.contents)
  return (
    <section
      aria-label={t('transfer.review', { name: picked.fileName })}
      className="flex flex-col gap-4 rounded-lg bg-slate-950/60 p-4 ring-1 ring-indigo-500/60"
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-slate-100">{picked.fileName}</p>
        <p className="text-sm text-slate-300">{t(`transfer.scope.${preview.scope}`)}</p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-400">
          {t('transfer.counts.areas', { count: preview.areas.length })}
        </dt>
        <dd className="min-w-0 truncate text-slate-100">{preview.areas.join(', ') || '—'}</dd>
        <dt className="text-slate-400">{t('transfer.counts.scenesLabel')}</dt>
        <dd className="text-slate-100 tabular-nums">{preview.scenes}</dd>
        <dt className="text-slate-400">{t('transfer.counts.unitsLabel')}</dt>
        <dd className="text-slate-100 tabular-nums">{preview.units}</dd>
        <dt className="text-slate-400">{t('transfer.counts.effectsLabel')}</dt>
        <dd className="text-slate-100 tabular-nums">{preview.effects}</dd>
        <dt className="text-slate-400">{t('transfer.counts.assetsLabel')}</dt>
        <dd className="text-slate-100 tabular-nums">
          {t('transfer.counts.assets', { count: preview.assets, size: formatBytes(preview.bytes) })}
        </dd>
      </dl>
      <p className="max-w-prose text-sm text-slate-400">{t('transfer.addsHint')}</p>
      {preview.hasSettings && (
        <Toggle
          label={t('transfer.withSettings')}
          description={t('transfer.withSettingsHint')}
          checked={settings}
          onChange={setSettings}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={busy} onClick={() => onImport(settings)}>
          <FileUp className="h-4 w-4" aria-hidden="true" />
          {busy ? t('transfer.importing') : t('transfer.import')}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          {t('library.delete.cancel')}
        </Button>
      </div>
    </section>
  )
}

/** What an import added, without what it did not. */
function importedWords(t: TFunction, result: ImportResult): string[] {
  const added = {
    areas: result.areaIds.length,
    scenes: result.scenes,
    units: result.units.added,
    effects: result.effects.added,
    assets: result.assets.added,
  }
  return (Object.keys(added) as (keyof typeof added)[])
    .filter((what) => added[what] > 0)
    .map((what) => t(`transfer.done.${what}`, { count: added[what] }))
}

/** After the import: what was added, and the way to the first area. */
function Done({ result, onOpen }: { result: ImportResult; onOpen: () => void }) {
  const { t } = useTranslation()
  const lines = importedWords(t, result)
  const reused = result.assets.reused + result.units.reused + result.effects.reused
  return (
    <div
      role="status"
      className="flex flex-col items-start gap-2 rounded-lg bg-emerald-950/40 p-4 ring-1 ring-emerald-800"
    >
      <p className="text-sm text-emerald-200">
        {lines.length > 0
          ? t('transfer.done.title', { what: lines.join(', ') })
          : t('transfer.done.nothing')}
      </p>
      {reused > 0 && (
        <p className="text-sm text-emerald-200/80">
          {t('transfer.done.reused', { count: reused })}
        </p>
      )}
      {result.settings && (
        <p className="text-sm text-emerald-200/80">{t('transfer.done.settings')}</p>
      )}
      {result.areaIds.length > 0 && (
        <Button size="sm" onClick={onOpen}>
          {t('transfer.done.open')}
        </Button>
      )}
    </div>
  )
}

/**
 * Backup and transfer: the whole library to a .fable file, and a .fable file (a backup, or
 * areas from another device or another GM) into this library.
 */
export function TransferBlock() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const { status, run } = useFableExport()
  const [incoming, setIncoming] = useState<ImportState>({ state: 'idle' })

  const read = async (file: File | undefined) => {
    if (!file) return
    setIncoming({ state: 'reading' })
    try {
      const contents = unpackFable(new Uint8Array(await file.arrayBuffer()))
      setIncoming({ state: 'review', picked: { fileName: file.name, contents } })
    } catch (error) {
      if (!(error instanceof FableFileError)) console.error('Could not read file', error)
      setIncoming({
        state: 'refused',
        problem: error instanceof FableFileError ? error.problem : 'unknown',
      })
    }
  }
  const apply = async (picked: Picked, settings: boolean) => {
    setIncoming({ state: 'importing', picked })
    try {
      const result = await importFable(picked.contents, { settings })
      setIncoming({ state: 'done', result })
    } catch (error) {
      console.error('Import failed', error)
      setIncoming({ state: 'refused', problem: 'unknown' })
    }
  }
  const openFirst = (areaId: string | undefined) => {
    if (areaId) useRegia.getState().openArea(areaId)
    void navigate(sectionPath('stage'))
  }

  return (
    <LibraryBlock title={t('transfer.title')} hint={t('transfer.hint')}>
      <div className="flex flex-wrap gap-2">
        <Button disabled={status.state === 'busy'} onClick={() => void run({ kind: 'backup' })}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {status.state === 'busy' ? t('transfer.exporting') : t('transfer.exportAll')}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".fable,application/zip"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('transfer.pick')}
          onChange={(e) => {
            void read(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <Button
          disabled={incoming.state === 'reading' || incoming.state === 'importing'}
          onClick={() => input.current?.click()}
        >
          <FileUp className="h-4 w-4" aria-hidden="true" />
          {t('transfer.pick')}
        </Button>
      </div>
      <ExportStatusLine status={status} />
      {incoming.state === 'reading' && (
        <p role="status" className="text-sm text-slate-300">
          {t('transfer.reading')}
        </p>
      )}
      {incoming.state === 'refused' && (
        <p role="alert" className="text-sm text-rose-300">
          {t(`transfer.problems.${incoming.problem}`)}
        </p>
      )}
      {(incoming.state === 'review' || incoming.state === 'importing') && (
        <Review
          key={incoming.picked.fileName}
          picked={incoming.picked}
          busy={incoming.state === 'importing'}
          onImport={(settings) => void apply(incoming.picked, settings)}
          onCancel={() => setIncoming({ state: 'idle' })}
        />
      )}
      {incoming.state === 'done' && (
        <Done result={incoming.result} onOpen={() => openFirst(incoming.result.areaIds[0])} />
      )}
    </LibraryBlock>
  )
}
