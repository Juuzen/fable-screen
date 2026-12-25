import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'

import { HEADING_ID, headingPosition, type LiveScene, type TextOverlay } from '@/domain'
import {
  AmbienceLayer,
  HeadingText,
  NarrativeScene,
  OverlayText,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from '@/features/display'

import { NO_GUIDES, type Guides } from '../layout/snapping'
import { nudge, SAFE_MARGIN, snapText } from './textPlacement'

type Point = { x: number; y: number }

type Props = {
  /** The scene as it would go on air: its picture and title block, without the texts. */
  scene: LiveScene
  texts: readonly TextOverlay[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onMove: (id: string, position: Point) => void
}

/** Anything on the stage the GM can place: a text, or the title block. */
type Placed = Pick<TextOverlay, 'id' | 'position'>

type Drag = { id: string; pointer: Point; from: Point; others: Placed[]; moved: boolean }

const PREVIEW_TIMING = { seconds: 0.3, delay: 0 }

/** Screen px the pointer travels before a press becomes a drag. */
const DRAG_START_PX = 3

/** Keeps the stage's scale (screen px per stage px) in step with the box's width. */
function useStageZoom() {
  const box = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(0)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const update = () => setZoom(el.clientWidth / STAGE_WIDTH)
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { box, zoom }
}

/**
 * The scene as the players would see it, with every text on it: drag a text to place it
 * (it snaps to the centre, the thirds, the safe margins and the other texts; Alt places it
 * freely), or focus it and use the arrows. Texts that start hidden are drawn fainter.
 */
export function TextStage({ scene, texts, selectedId, onSelect, onMove }: Props) {
  const { t } = useTranslation()
  const { box, zoom } = useStageZoom()
  const drag = useRef<Drag | null>(null)
  const [live, setLive] = useState<{ id: string; at: Point } | null>(null)
  const [guides, setGuides] = useState<Guides>(NO_GUIDES)
  const hairline = 1 / Math.max(zoom, 0.01)

  const heading = scene.heading
  const placedHeading: Placed | null = heading && {
    id: HEADING_ID,
    position: headingPosition(heading.place),
  }
  const placed = [...texts, ...(placedHeading ? [placedHeading] : [])]

  const start = (text: Placed) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    onSelect(text.id)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: text.id,
      pointer: { x: e.clientX, y: e.clientY },
      from: text.position,
      others: placed.filter((o) => o.id !== text.id),
      moved: false,
    }
  }
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || zoom === 0) return
    const dx = e.clientX - d.pointer.x
    const dy = e.clientY - d.pointer.y
    if (!d.moved && Math.hypot(dx, dy) < DRAG_START_PX) return
    d.moved = true
    const target = { x: d.from.x + dx / zoom, y: d.from.y + dy / zoom }
    const snapped = snapText(target, d.others, { free: e.altKey, zoom })
    setGuides(snapped.guides)
    setLive({ id: d.id, at: { x: snapped.x, y: snapped.y } })
  }
  const end = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved && live?.id === d.id) onMove(d.id, live.at)
    setLive(null)
    setGuides(NO_GUIDES)
  }

  /** What makes a text on the stage draggable, by pointer and by keyboard. */
  const handle = (item: Placed) => ({
    role: 'button',
    tabIndex: 0,
    'aria-pressed': item.id === selectedId,
    'aria-keyshortcuts': 'ArrowLeft ArrowRight ArrowUp ArrowDown',
    'data-testid': `stage-text-${item.id}`,
    className: 'cursor-move focus-visible:outline-none',
    onFocus: () => onSelect(item.id),
    onPointerDown: start(item),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown: (e: ReactKeyboardEvent) => {
      const next = nudge(item.position, e.key, e.shiftKey)
      if (!next) return
      e.preventDefault()
      onMove(item.id, next)
    },
  })
  const outline = (id: string) => ({
    outline:
      id === selectedId
        ? `${2 * hairline}px solid var(--color-focus)`
        : `${hairline}px dashed rgba(255,255,255,0.35)`,
    outlineOffset: 6 * hairline,
  })

  return (
    <div
      ref={box}
      data-testid="text-stage"
      className="relative w-full touch-none overflow-hidden rounded-lg bg-black scheme-dark ring-1 ring-edge select-none"
      style={{ aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}` }}
      onPointerDown={(e) => {
        if (e.button === 0) onSelect(null)
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, transform: `scale(${zoom})` }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <NarrativeScene scene={scene} />
          <AmbienceLayer effects={scene.effects} timing={PREVIEW_TIMING} />
        </div>
        {/* The title-safe area: texts inside it are never cut by a screen's edges. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute border-dashed border-white/20"
          style={{ inset: SAFE_MARGIN, borderWidth: hairline }}
        />
        {heading && placedHeading && (
          <HeadingText
            {...handle(placedHeading)}
            aria-label={t('heading.handle', { text: heading.title || heading.subtitle })}
            heading={
              live?.id === HEADING_ID
                ? { ...heading, place: { ...heading.place, position: live.at } }
                : heading
            }
            style={outline(HEADING_ID)}
          />
        )}
        {texts.map((text, i) => {
          const empty = text.text.trim() === ''
          const label = empty ? t('texts.untitled') : text.text
          return (
            <OverlayText
              key={text.id}
              {...handle(text)}
              aria-label={t('texts.editor.handle', { number: i + 1, text: label })}
              text={label}
              textStyle={text.style}
              position={live?.id === text.id ? live.at : text.position}
              anchor={text.anchor}
              style={{
                opacity: text.autoShow ? (empty ? 0.5 : 1) : 0.55,
                ...outline(text.id),
              }}
            />
          )
        })}
        {guides.vertical.map((x) => (
          <div
            key={`v${x}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 bg-accent-ink"
            style={{ left: x, width: 1.5 * hairline }}
          />
        ))}
        {guides.horizontal.map((y) => (
          <div
            key={`h${y}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bg-accent-ink"
            style={{ top: y, height: 1.5 * hairline }}
          />
        ))}
      </div>
    </div>
  )
}
