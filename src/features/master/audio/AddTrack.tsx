import { Plus, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { AssetId } from '@/domain'
import { Button } from '@/shared/ui/Button'
import { Popover } from '@/shared/ui/Popover'

import { LibraryChooser } from '../assets/AssetPicker'
import { ACCEPT, uploadAsset, type UploadProblem } from '../assets/uploadAsset'
import { useUploadMessage } from '../assets/uploadMessage'

/** A button that adds a track: one of the library's, or a new file. */
export function AddTrack({
  use,
  label,
  disabled,
  onAdd,
}: {
  use: 'music' | 'ambient'
  label: string
  disabled?: boolean
  onAdd: (assetId: AssetId) => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<UploadProblem | null>(null)
  const message = useUploadMessage()

  if (disabled) {
    return (
      <Button size="sm" disabled>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {label}
      </Button>
    )
  }
  return (
    <Popover
      label={label}
      align="start"
      panelClassName="w-[min(24rem,calc(100vw-2rem))]"
      triggerClassName="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md bg-slate-800 px-2.5 text-sm font-medium text-slate-100 ring-1 ring-slate-600 transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 aria-expanded:bg-slate-700"
      trigger={
        <>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {label}
        </>
      }
    >
      {(close) => {
        const add = (id: AssetId) => {
          onAdd(id)
          close()
        }
        return (
          <div className="flex flex-col gap-3">
            <LibraryChooser role="music" use={use} value={null} onPick={add} />
            <input
              ref={input}
              type="file"
              accept={ACCEPT.music}
              className="sr-only"
              tabIndex={-1}
              aria-label={`${label}: ${t('assets.upload')}`}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setBusy(true)
                const track = { music: use === 'music', ambient: use === 'ambient' }
                const result = await uploadAsset(file, 'music', track)
                setBusy(false)
                setProblem(result.problem)
                if (result.asset) add(result.asset.id)
              }}
            />
            <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              {busy ? t('assets.uploading') : t('assets.upload')}
            </Button>
            {problem && (
              <p role="alert" className="text-sm text-rose-300">
                {message(problem, 'music')}
              </p>
            )}
          </div>
        )
      }}
    </Popover>
  )
}
