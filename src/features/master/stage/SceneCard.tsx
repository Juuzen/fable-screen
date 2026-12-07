import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Film, GripVertical, Image, ImageOff, Music, Swords, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useAssetMeta } from '@/app/library/assetHooks'
import type { Scene } from '@/domain'

import { AssetThumb } from '../assets/AssetThumb'
import { dragHandle } from './dragHandle'
import { sceneDragId } from './regiaModel'

/** The picture a scene shows: its media, or the background of a battle. */
const pictureOf = (scene: Scene) =>
  scene.kind === 'narrative' ? (scene.media?.assetId ?? null) : scene.backgroundAssetId

const hasMusic = (scene: Scene) =>
  scene.kind === 'narrative' ? scene.audio.assetId !== null : scene.musicAssetId !== null

/**
 * What kind of picture, in a word, with its icon; null for a still image, the common case,
 * so the grid only speaks up for what differs.
 */
function useKind(scene: Scene): { label: string; icon: LucideIcon } | null {
  const { t } = useTranslation()
  const meta = useAssetMeta(pictureOf(scene))
  if (scene.kind === 'battle') return { label: t('stage.kind.battle'), icon: Swords }
  if (!meta) return { label: t('stage.kind.none'), icon: ImageOff }
  if (meta.kind === 'video') return { label: t('stage.kind.video'), icon: Film }
  return meta.mime === 'image/gif' ? { label: 'GIF', icon: Image } : null
}

type Props = {
  scene: Scene
  selected: boolean
  onAir: boolean
  onSelect: () => void
  /** Double click (or Enter on the card): straight on air. */
  onGoLive: () => void
}

/**
 * One scene of the open area: its picture, name and kind. Selected (indigo) and on air (rose
 * tally frame and tag) are separate states: a click only selects. Dragged by the whole card
 * with the mouse, or by its grip with the keyboard (Space, arrows, Space).
 */
export function SceneCard({ scene, selected, onAir, onSelect, onGoLive }: Props) {
  const { t } = useTranslation()
  const kind = useKind(scene)
  const KindIcon = kind?.icon
  const picture = pictureOf(scene)
  const NoPicture = scene.kind === 'battle' ? Swords : ImageOff
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sceneDragId(scene.id) })
  const music = hasMusic(scene)
  // Named by its title; on air, kind and music are read after it.
  const ids = {
    name: `scene-name-${scene.id}`,
    onAir: `scene-on-air-${scene.id}`,
    kind: `scene-kind-${scene.id}`,
    music: `scene-music-${scene.id}`,
  }
  const described = [onAir && ids.onAir, kind && ids.kind, music && ids.music].filter(Boolean)

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onPointerDown={dragHandle(listeners).onPointerDown}
      className={`group relative rounded-lg p-1.5 transition-colors ${
        selected ? 'bg-indigo-600/20 ring-2 ring-indigo-500' : 'hover:bg-slate-800/60'
      } ${isDragging ? 'z-10 opacity-80 shadow-[0_10px_30px_rgba(0,0,0,0.55)]' : ''}`}
    >
      <button
        type="button"
        data-scene-card={scene.id}
        aria-current={selected || undefined}
        aria-labelledby={ids.name}
        aria-describedby={described.length > 0 ? described.join(' ') : undefined}
        onClick={onSelect}
        onDoubleClick={onGoLive}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.repeat) return
          e.preventDefault()
          onSelect()
          onGoLive()
        }}
        className="flex w-full flex-col gap-1.5 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-400"
      >
        <span
          className={`relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md bg-slate-950 ${
            onAir ? 'ring-3 ring-rose-500' : 'ring-1 ring-white/10'
          }`}
        >
          {picture ? (
            <AssetThumb assetId={picture} fit="cover" />
          ) : (
            <NoPicture className="h-7 w-7 text-slate-600" aria-hidden="true" />
          )}
          {onAir && (
            <span
              id={ids.onAir}
              className="absolute top-1.5 left-1.5 rounded-sm bg-rose-600 px-1.5 py-0.5 text-xs font-bold tracking-wider text-white"
            >
              {t('stage.onAirTag')}
            </span>
          )}
          {kind && KindIcon && (
            <span
              id={ids.kind}
              className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-sm bg-slate-950/80 px-1.5 py-0.5 text-xs text-slate-200"
            >
              <KindIcon className="h-3 w-3" aria-hidden="true" />
              {kind.label}
            </span>
          )}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 px-0.5 pb-0.5">
          <span id={ids.name} className="truncate text-sm font-medium text-slate-100">
            {scene.name}
          </span>
          {music && (
            <Music
              id={ids.music}
              className="h-3.5 w-3.5 shrink-0 text-slate-400"
              aria-label={t('stage.hasMusic')}
            />
          )}
        </span>
      </button>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        // The mouse drags the whole card (above); the keyboard picks it up here.
        onKeyDown={dragHandle(listeners).onKeyDown}
        aria-label={t('stage.dragScene', { name: scene.name })}
        title={t('stage.dragHint')}
        className="absolute top-3 right-3 inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-950/80 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100 hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  )
}
