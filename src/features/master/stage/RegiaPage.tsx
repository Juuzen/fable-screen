import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Map as MapIcon, Plus, Swords } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { useAreas, useAreaScenes, useScene, useSceneCounts } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { goLive } from '@/app/show/liveScene'
import { showStore, useShowStore } from '@/app/store'
import { createEncounter, createNarrativeScene, type Scene } from '@/domain'
import { Button } from '@/shared/ui/Button'

import { scenePath, sectionPath } from '../shell/sections'
import { AreaColumn } from './AreaColumn'
import { toggleAllTexts, toggleHeading, toggleTextAt } from './liveTexts'
import { EncounterPicker } from './EncounterPicker'
import { OnAirPanel } from './OnAirPanel'
import { PreviewPanel } from './PreviewPanel'
import {
  areaDragId,
  defaultSelection,
  NO_AREA,
  planDrop,
  sceneDragId,
  stepInGrid,
  type GridStep,
} from './regiaModel'
import { useRegia } from './regiaStore'
import { SceneCard } from './SceneCard'

const ARROWS: Record<string, GridStep> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
}

/** Where typing, a menu or a dialog owns the keys. */
const OWNS_KEYS =
  'input, textarea, select, [contenteditable="true"], [role="menu"], [role="dialog"]'

const focusCard = (id: string) =>
  document.querySelector<HTMLElement>(`[data-scene-card="${id}"]`)?.focus()

/**
 * Enter or double click: a narrative scene goes on air; a battle does what its preview's
 * primary command does (prepare the field, or start), confirmation included.
 */
function useGoLive() {
  const press = useRegia((s) => s.press)
  return (scene: Scene) => {
    if (scene.kind === 'battle') press(scene.id)
    else void goLive(scene.id)
  }
}

/**
 * Arrows walk the scenes of the open area (up and down by rows), Enter sends the selected one
 * on air, I recalls an encounter, B covers the screen, T and 1–9 show and hide the live scene's texts. Off while
 * typing; a card's own Enter wins.
 */
function useRegiaShortcuts(
  scenes: Scene[],
  selected: Scene | null,
  gridRef: RefObject<HTMLUListElement | null>,
  pickerRef: RefObject<HTMLDivElement | null>,
) {
  const select = useRegia((s) => s.select)
  const act = useGoLive()
  const selectedId = selected?.id ?? null
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
    const target = e.target instanceof HTMLElement ? e.target : null
    if (target?.closest(OWNS_KEYS)) return

    const step = ARROWS[e.key]
    if (step) {
      const grid = gridRef.current
      const columns = grid
        ? getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1
        : 1
      const current = scenes.findIndex((s) => s.id === selectedId)
      const next = stepInGrid(current, step, scenes.length, columns)
      const scene = next === null ? undefined : scenes[next]
      if (!scene) return
      e.preventDefault()
      select(scene.id)
      focusCard(scene.id)
    } else if (e.key === 'Enter' && (target === null || target === document.body) && selected) {
      e.preventDefault()
      act(selected)
    } else if (e.key.toLowerCase() === 'b' && !e.shiftKey && !e.repeat) {
      e.preventDefault()
      const { show, dispatch } = showStore.getState()
      dispatch({ type: 'SET_BLACKOUT', on: !show.blackout.on })
    } else if (e.key.toLowerCase() === 'i' && !e.shiftKey && !e.repeat) {
      e.preventDefault()
      pickerRef.current?.querySelector('button')?.click()
    } else if (e.key.toLowerCase() === 't' && !e.shiftKey && !e.repeat) {
      e.preventDefault()
      const { show, dispatch } = showStore.getState()
      toggleAllTexts(show).forEach((c) => dispatch(c))
    } else if (/^[0-9]$/.test(e.key) && !e.repeat) {
      const { show, dispatch } = showStore.getState()
      const command = e.key === '0' ? toggleHeading(show) : toggleTextAt(show, Number(e.key) - 1)
      if (!command) return
      e.preventDefault()
      dispatch(command)
    }
  })

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}

/** What is open: an area, or the scenes in none. */
type OpenArea = { id: string; name: string }

/** The open area: its scenes and encounters as cards, and the way to add one. */
function SceneColumn({
  area,
  scenes,
  selectedId,
  liveId,
  gridRef,
  pickerRef,
}: {
  area: OpenArea
  scenes: Scene[]
  selectedId: string | null
  liveId: string | null
  gridRef: RefObject<HTMLUListElement | null>
  pickerRef: RefObject<HTMLDivElement | null>
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const select = useRegia((s) => s.select)
  const act = useGoLive()
  const [busy, setBusy] = useState(false)
  // Encounters in no area live in their own section, not here.
  const loose = area.id === NO_AREA

  const create = async (kind: 'narrative' | 'battle') => {
    setBusy(true)
    const id = crypto.randomUUID()
    const scene =
      kind === 'narrative'
        ? createNarrativeScene(id, t('stage.scenes.newNarrative'))
        : createEncounter(id, t('stage.scenes.newBattle'))
    await library.addScene(scene, loose ? null : area.id)
    select(id)
    void navigate(`${scenePath(id)}?new=1`)
  }

  return (
    <section aria-labelledby="regia-area" className="flex min-h-0 min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2
          id="regia-area"
          className="font-display min-w-0 truncate text-2xl font-bold tracking-wide text-white"
        >
          {area.name}
        </h2>
        <span className="shrink-0 text-sm text-slate-400 tabular-nums">
          {t('stage.areas.count', { count: scenes.length })}
        </span>
        <div className="ml-auto flex shrink-0 gap-1.5">
          <Button
            size="sm"
            disabled={busy}
            aria-label={t('stage.scenes.addNarrative')}
            title={t('stage.scenes.addNarrative')}
            onClick={() => void create('narrative')}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('stage.scenes.addNarrativeShort')}
          </Button>
          {!loose && (
            <Button
              size="sm"
              disabled={busy}
              aria-label={t('stage.scenes.addBattle')}
              title={t('stage.scenes.addBattle')}
              onClick={() => void create('battle')}
            >
              <Swords className="h-4 w-4" aria-hidden="true" />
              {t('stage.scenes.addBattleShort')}
            </Button>
          )}
          <EncounterPicker ref={pickerRef} />
        </div>
      </header>

      {scenes.length === 0 ? (
        <p className="max-w-prose rounded-lg border border-dashed border-slate-700 px-5 py-8 text-sm text-slate-300">
          {t('stage.scenes.empty')}
        </p>
      ) : (
        <SortableContext
          items={scenes.map((s) => sceneDragId(s.id))}
          strategy={rectSortingStrategy}
        >
          <ul
            ref={gridRef}
            aria-label={t('stage.scenes.label', { area: area.name })}
            className="-m-1.5 grid min-h-0 grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] content-start gap-2 overflow-y-auto p-1.5"
          >
            {scenes.map((scene) => (
              <SceneCard
                key={scene.id}
                scene={scene}
                selected={scene.id === selectedId}
                onAir={scene.id === liveId}
                onSelect={() => select(scene.id)}
                onGoLive={() => act(scene)}
              />
            ))}
          </ul>
        </SortableContext>
      )}
    </section>
  )
}

/** First visit: a campaign needs a place before it has scenes. */
function NoAreas() {
  const { t } = useTranslation()
  const openArea = useRegia((s) => s.openArea)
  return (
    <div className="flex max-w-prose flex-col items-start gap-4 rounded-lg border border-dashed border-slate-700 px-6 py-8">
      <MapIcon className="h-6 w-6 text-indigo-300" aria-hidden="true" />
      <p className="text-base text-slate-200">{t('stage.areas.empty')}</p>
      <Button
        variant="primary"
        onClick={() =>
          void library.createArea(t('stage.areas.firstName')).then((a) => openArea(a.id))
        }
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('stage.areas.createFirst')}
      </Button>
      <Link
        to={sectionPath('settings')}
        className="text-sm text-indigo-300 underline-offset-2 hover:underline"
      >
        {t('stage.areas.importInstead')}
      </Link>
    </div>
  )
}

/**
 * The Regia, home of the Master: areas on the left, the open area's scenes in the middle,
 * and on the right the selected scene before it goes on air and what the players see now.
 */
export function RegiaPage() {
  const { t } = useTranslation()
  const areas = useAreas()
  const counts = useSceneCounts() ?? {}
  const liveId = useShowStore((s) => s.show.live?.sceneId ?? null)
  const liveAreaId = useScene(liveId)?.areaId ?? null
  const { areaId, sceneId, openArea } = useRegia()
  const gridRef = useRef<HTMLUListElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const loose = useAreaScenes(null)
  const picked = useScene(sceneId)

  // What the GM opened, else the area on air, else the first; the loose scenes when that is all.
  const looseArea = loose?.length ? { id: NO_AREA, name: t('stage.areas.none') } : null
  const area: OpenArea | null =
    (areaId === NO_AREA ? looseArea : null) ??
    areas?.find((a) => a.id === areaId) ??
    areas?.find((a) => a.id === liveAreaId) ??
    areas?.[0] ??
    looseArea
  const scenes = useAreaScenes(area && area.id !== NO_AREA ? area.id : null)
  // An encounter recalled from another area is selected too, though its card is not here.
  const selected =
    scenes?.find((s) => s.id === sceneId) ??
    (picked?.kind === 'battle' ? picked : defaultSelection(scenes ?? [], liveId))

  useRegiaShortcuts(scenes ?? [], selected, gridRef, pickerRef)

  const sensors = useSensors(
    // A few pixels of travel before a drag starts, so a click still selects.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const plan = planDrop(String(active.id), over ? String(over.id) : null, {
      areaIds: areas?.map((a) => a.id) ?? [],
      openAreaId: area?.id ?? null,
      sceneIds: scenes?.map((s) => s.id) ?? [],
    })
    if (plan?.type === 'reorderAreas') void library.reorderAreas(plan.ids)
    else if (plan?.type === 'moveScene') {
      void library.moveScene(plan.sceneId, plan.areaId === NO_AREA ? null : plan.areaId, plan.index)
    }
  }

  if (areas === undefined || loose === undefined) return null

  return (
    <div className="flex flex-col gap-4 @5xl:h-[calc(100dvh-7rem)]">
      <h1 className="sr-only">{t('master.nav.stage')}</h1>
      {areas.length === 0 && loose.length === 0 ? (
        <NoAreas />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <div className="grid min-h-0 flex-1 gap-6 @5xl:grid-cols-[13.5rem_minmax(0,1fr)_21rem] @7xl:grid-cols-[15rem_minmax(0,1fr)_25rem]">
            <SortableContext
              items={areas.map((a) => areaDragId(a.id))}
              strategy={verticalListSortingStrategy}
            >
              <AreaColumn
                areas={areas}
                counts={counts}
                looseCount={loose.length}
                openAreaId={area?.id ?? null}
                liveAreaId={liveAreaId}
                onOpen={openArea}
              />
            </SortableContext>

            {area && scenes && (
              <SceneColumn
                area={area}
                scenes={scenes}
                selectedId={selected?.id ?? null}
                liveId={liveId}
                gridRef={gridRef}
                pickerRef={pickerRef}
              />
            )}

            <div className="flex min-h-0 flex-col gap-5 overflow-y-auto @5xl:-mr-2 @5xl:pr-2">
              <PreviewPanel scene={selected} />
              <OnAirPanel />
            </div>
          </div>
        </DndContext>
      )}
    </div>
  )
}
