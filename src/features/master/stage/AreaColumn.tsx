import { useDroppable } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CircleDashed, Download, GripVertical, MapPin, Pencil, Plus } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { library } from '@/app/library/library'
import { MAX_AREA_NAME, type Area } from '@/domain'
import { Button } from '@/shared/ui/Button'
import { TextField } from '@/shared/ui/fields'

import { AssetPicker } from '../assets/AssetPicker'
import { AssetThumb } from '../assets/AssetThumb'
import { ExportStatusLine } from '../transfer/ExportStatusLine'
import { useFableExport } from '../transfer/useFableExport'
import { dragHandle } from './dragHandle'
import { areaDragId, NO_AREA } from './regiaModel'

/** Name field for a new area, or for renaming one. Enter saves, Escape cancels. */
function AreaNameForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: string
  submitLabel: string
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial)
  const trimmed = name.trim()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (trimmed) onSubmit(trimmed)
  }
  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      className="flex flex-col gap-2"
    >
      <TextField
        label={t('stage.areas.name')}
        value={name}
        maxLength={MAX_AREA_NAME}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={!trimmed}>
          {submitLabel}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {t('library.delete.cancel')}
        </Button>
      </div>
    </form>
  )
}

/** Name, cover, export and deletion of an area, in place of its row. */
function AreaEditor({ area, count, onDone }: { area: Area; count: number; onDone: () => void }) {
  const { t } = useTranslation()
  const [armed, setArmed] = useState(false)
  const exporter = useFableExport()
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-slate-900 p-3 ring-1 ring-indigo-500/60">
      <AreaNameForm
        initial={area.name}
        submitLabel={t('stage.areas.save')}
        onSubmit={(name) => void library.saveArea({ ...area, name }).then(onDone)}
        onCancel={onDone}
      />
      <AssetPicker
        role="background"
        label={t('stage.areas.cover')}
        value={area.coverAssetId}
        onChange={(coverAssetId) => void library.saveArea({ ...area, coverAssetId })}
      />
      <p className="text-xs text-slate-400">{t('stage.areas.coverHint')}</p>
      <div className="flex flex-col items-start gap-1.5 border-t border-slate-800 pt-3">
        <Button
          size="sm"
          title={t('transfer.exportAreaHint')}
          disabled={exporter.status.state === 'busy'}
          onClick={() => void exporter.run({ kind: 'areas', areaIds: [area.id] })}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {exporter.status.state === 'busy' ? t('transfer.exporting') : t('transfer.exportArea')}
        </Button>
        <ExportStatusLine status={exporter.status} />
      </div>
      <div className="border-t border-slate-800 pt-3">
        {armed ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-rose-200">{t('stage.areas.deleteWarning', { count })}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" autoFocus onClick={() => void library.deleteArea(area.id, 'keep')}>
                {t('stage.areas.deleteKeep')}
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => void library.deleteArea(area.id, 'delete')}
              >
                {t('stage.areas.deleteAll')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setArmed(false)}>
                {t('library.delete.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-300"
            onClick={() => setArmed(true)}
          >
            {t('stage.areas.delete')}
          </Button>
        )}
      </div>
    </div>
  )
}

type RowProps = {
  area: Area
  count: number
  open: boolean
  onAir: boolean
  onOpen: () => void
  onEdit: () => void
}

/** One area: cover, name, how many scenes; a rose dot when the scene on air is in it. */
function AreaRow({ area, count, open, onAir, onOpen, onEdit }: RowProps) {
  const { t } = useTranslation()
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isOver,
    isDragging,
  } = useSortable({ id: areaDragId(area.id) })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onPointerDown={dragHandle(listeners).onPointerDown}
      className={`group relative flex items-center rounded-md transition-colors ${
        open ? 'bg-indigo-600/20 ring-1 ring-indigo-500/70' : 'hover:bg-slate-800/60'
      } ${isOver && !isDragging ? 'ring-2 ring-indigo-400' : ''} ${isDragging ? 'z-10 opacity-80' : ''}`}
    >
      <button
        type="button"
        aria-current={open || undefined}
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-1.5 pr-6 pl-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-400"
      >
        <span className="flex h-8 w-13 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-slate-800 ring-1 ring-white/10">
          {area.coverAssetId ? (
            <AssetThumb assetId={area.coverAssetId} fit="cover" />
          ) : (
            <MapPin className="h-4 w-4 text-slate-500" aria-hidden="true" />
          )}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-slate-100">{area.name}</span>
          <span className="text-xs text-slate-400 tabular-nums">
            {t('stage.areas.count', { count })}
          </span>
        </span>
        {onAir && (
          <>
            <span className="sr-only">{t('stage.areas.onAir')}</span>
            <span
              aria-hidden="true"
              className="absolute top-1/2 right-3 h-2 w-2 -translate-y-1/2 rounded-full bg-rose-500 group-focus-within:opacity-0 group-hover:opacity-0"
            />
          </>
        )}
      </button>
      <div className="absolute right-1 flex rounded-md bg-slate-900 opacity-0 shadow-[-8px_0_8px_rgb(15_23_42)] transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={onEdit}
          aria-label={t('stage.areas.edit', { name: area.name })}
          title={t('stage.areas.edit', { name: area.name })}
          className="inline-flex h-7 w-6 items-center justify-center rounded-md text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          onKeyDown={dragHandle(listeners).onKeyDown}
          aria-label={t('stage.areas.drag', { name: area.name })}
          title={t('stage.dragHint')}
          className="inline-flex h-7 w-6 items-center justify-center rounded-md text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

/** The scenes in no area, when there are any. A scene dropped here leaves its area. */
function LooseRow({ count, open, onOpen }: { count: number; open: boolean; onOpen: () => void }) {
  const { t } = useTranslation()
  const { setNodeRef, isOver } = useDroppable({ id: areaDragId(NO_AREA) })
  return (
    <li
      ref={setNodeRef}
      className={`rounded-md transition-colors ${
        open ? 'bg-indigo-600/20 ring-1 ring-indigo-500/70' : 'hover:bg-slate-800/60'
      } ${isOver ? 'ring-2 ring-indigo-400' : ''}`}
    >
      <button
        type="button"
        aria-current={open || undefined}
        onClick={onOpen}
        className="flex w-full items-center gap-2.5 rounded-md py-1.5 pr-2 pl-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-400"
      >
        <span className="flex h-8 w-13 shrink-0 items-center justify-center">
          <CircleDashed className="h-4 w-4 text-slate-500" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-slate-300">
            {t('stage.areas.none')}
          </span>
          <span className="text-xs text-slate-400 tabular-nums">
            {t('stage.areas.count', { count })}
          </span>
        </span>
      </button>
    </li>
  )
}

type Props = {
  areas: Area[]
  counts: Record<string, number>
  /** How many scenes are in no area; their row only shows when there are some. */
  looseCount: number
  openAreaId: string | null
  liveAreaId: string | null
  onOpen: (areaId: string) => void
}

/** The places of the campaign, in the GM's order. Scenes dragged onto an area move there. */
export function AreaColumn({ areas, counts, looseCount, openAreaId, liveAreaId, onOpen }: Props) {
  const { t } = useTranslation()
  const headingId = useId()
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const create = async (name: string) => {
    const area = await library.createArea(name)
    setCreating(false)
    onOpen(area.id)
  }

  return (
    <nav aria-labelledby={headingId} className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between pl-1.5">
        <h2
          id={headingId}
          className="text-xs font-semibold tracking-wider text-slate-400 uppercase"
        >
          {t('stage.areas.title')}
        </h2>
        {!creating && (
          <Button size="sm" variant="ghost" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('stage.areas.create')}
          </Button>
        )}
      </div>
      {creating && (
        <AreaNameForm
          initial=""
          submitLabel={t('stage.areas.createConfirm')}
          onSubmit={(name) => void create(name)}
          onCancel={() => setCreating(false)}
        />
      )}
      <ul className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto px-1 py-1">
        {areas.map((area) =>
          area.id === editingId ? (
            <li key={area.id}>
              <AreaEditor
                area={area}
                count={counts[area.id] ?? 0}
                onDone={() => setEditingId(null)}
              />
            </li>
          ) : (
            <AreaRow
              key={area.id}
              area={area}
              count={counts[area.id] ?? 0}
              open={area.id === openAreaId}
              onAir={area.id === liveAreaId}
              onOpen={() => onOpen(area.id)}
              onEdit={() => setEditingId(area.id)}
            />
          ),
        )}
        {looseCount > 0 && (
          <LooseRow
            count={looseCount}
            open={openAreaId === NO_AREA}
            onOpen={() => onOpen(NO_AREA)}
          />
        )}
      </ul>
    </nav>
  )
}
