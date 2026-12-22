import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

import { useDismiss } from './useDismiss'

type Props = {
  /** What the trigger shows (icon and/or text). */
  trigger: ReactNode
  /** Accessible name of the trigger and of the panel. */
  label: string
  /** Tooltip of the trigger. */
  title?: string
  /** Trigger look; defaults to the secondary button. */
  triggerClassName?: string
  /** Which trigger edge the panel lines up with. */
  align?: 'start' | 'end'
  panelClassName?: string
  /** Content, or a function of `close` for panels that close themselves (e.g. after a pick). */
  children: ReactNode | ((close: () => void) => ReactNode)
}

const TRIGGER =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-slate-800 px-4 text-sm font-medium text-slate-100 ring-1 ring-slate-600 transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 aria-expanded:bg-slate-700'

const GAP = 8
const MARGIN = 8

/**
 * Where the panel goes: under the trigger, or above it when there is more room there, kept
 * inside the window. Fixed, so a scrolling column around the trigger never cuts it.
 */
function placePanel(trigger: DOMRect, panel: HTMLElement, align: 'start' | 'end'): CSSProperties {
  const width = panel.offsetWidth
  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const wanted = align === 'end' ? trigger.right - width : trigger.left
  const left = Math.max(MARGIN, Math.min(wanted, viewport.width - width - MARGIN))
  const height = Math.min(panel.scrollHeight, viewport.height - 2 * MARGIN)
  const below = viewport.height - trigger.bottom - GAP - MARGIN
  const above = trigger.top - GAP - MARGIN
  const wantedTop =
    height <= below || below >= above ? trigger.bottom + GAP : trigger.top - GAP - height
  const top = Math.max(MARGIN, Math.min(wantedTop, viewport.height - height - MARGIN))
  return { left, top, maxHeight: viewport.height - 2 * MARGIN }
}

/**
 * A panel of controls anchored to a button (non-modal dialog). Opening moves focus inside;
 * Escape or a click outside closes it and Escape gives focus back to the trigger.
 */
export function Popover({
  trigger,
  label,
  title,
  triggerClassName = TRIGGER,
  align = 'end',
  panelClassName = 'w-80',
  children,
}: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const [place, setPlace] = useState<CSSProperties | null>(null)
  useDismiss(open, container, close, button)

  useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      if (button.current && panel.current) {
        setPlace(placePanel(button.current.getBoundingClientRect(), panel.current, align))
      }
    }
    update()
    // The panel may grow while open (a list getting longer): it must stay on the screen.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    for (const child of panel.current?.children ?? []) observer?.observe(child)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const first = panel.current?.querySelector<HTMLElement>(
      'button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    ;(first ?? panel.current)?.focus()
  }, [open])

  return (
    <div ref={container} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={title ?? label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        onClick={() => setOpen((o) => !o)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={panel}
          id={`${id}-panel`}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          // Transparent, not hidden, until placed: a hidden element cannot take the focus.
          style={{ position: 'fixed', ...(place ?? { opacity: 0 }) }}
          className={`z-50 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-[0_10px_30px_rgba(0,0,0,0.55)] focus:outline-none ${panelClassName}`}
        >
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}
