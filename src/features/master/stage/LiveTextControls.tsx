import { MessageSquareText, Timer, Type } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { useShowStore } from '@/app/store'
import { DEFAULT_TEXT_STYLE, HEADING_ID, MAX_TEXT_LENGTH, type QuickText } from '@/domain'
import { Popover } from '@/shared/ui/Popover'

import { FontSelect } from '../fonts/FontSelect'
import {
  anyTextVisible,
  liveTexts,
  QUICK_TEXT_SIZES,
  liveHeading,
  toggleAllTexts,
  toggleHeading,
  toggleTextAt,
} from './liveTexts'
import { KBD, WINDOW_BUTTON } from './windowButton'

const ON = 'bg-window-frame text-window-mid'
const OFF = 'bg-black/25 text-window-ink hover:bg-black/40'

/**
 * The texts of the scene on air, each a switch (1–9), and one for all of them (T). Hidden
 * when the scene has none, or while the battle holds the screen.
 */
export function LiveTexts() {
  const { t } = useTranslation()
  const show = useShowStore((s) => s.show)
  const dispatch = useShowStore((s) => s.dispatch)
  const texts = liveTexts(show)
  const heading = liveHeading(show)
  if (texts.length === 0 && !heading) return null
  const headingOn = show.textVisibility[HEADING_ID] === true
  const any = anyTextVisible(show)

  return (
    <div role="group" aria-label={t('texts.live.label')} className="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={any}
        aria-keyshortcuts="T"
        title={t('texts.live.allHint')}
        onClick={() => toggleAllTexts(show).forEach((c) => dispatch(c))}
        className={`${WINDOW_BUTTON} h-8 px-2 ${any ? ON : OFF}`}
      >
        <Type className="h-4 w-4" aria-hidden="true" />
        {t('texts.live.all')}
        <kbd className={KBD} aria-hidden="true">
          T
        </kbd>
      </button>
      {heading && (
        <button
          type="button"
          aria-pressed={headingOn}
          aria-keyshortcuts="0"
          title={t('heading.live')}
          onClick={() => {
            const command = toggleHeading(show)
            if (command) dispatch(command)
          }}
          className={`${WINDOW_BUTTON} h-8 max-w-full min-w-0 px-2 font-medium ${headingOn ? ON : OFF}`}
        >
          <kbd className={KBD} aria-hidden="true">
            0
          </kbd>
          <span className="max-w-40 truncate">{heading.title.trim() || heading.subtitle}</span>
        </button>
      )}
      {texts.map((text, i) => {
        const on = show.textVisibility[text.id] === true
        const label = text.text.trim() || t('texts.untitled')
        return (
          <button
            key={text.id}
            type="button"
            aria-pressed={on}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            title={label}
            onClick={() => {
              const command = toggleTextAt(show, i)
              if (command) dispatch(command)
            }}
            className={`${WINDOW_BUTTON} h-8 max-w-full min-w-0 px-2 font-medium ${on ? ON : OFF}`}
          >
            {i < 9 && (
              <kbd className={KBD} aria-hidden="true">
                {i + 1}
              </kbd>
            )}
            <span className="max-w-40 truncate">{label}</span>
            {text.autoHideSeconds !== null && (
              <>
                <Timer className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                <span className="sr-only">
                  {t('texts.live.autoHide', { seconds: text.autoHideSeconds })}
                </span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

const EMPTY_QUICK_TEXT: QuickText = { text: '', style: { ...DEFAULT_TEXT_STYLE }, visible: false }

const SEGMENT = 'control h-9 flex-1 px-2 text-sm font-medium ring-1 focus-visible:outline-focus'

/** A line written at the table, shown on the lower third of the screen when the GM wants. */
function QuickTextPanel() {
  const { t } = useTranslation()
  const id = useId()
  const quick = useShowStore((s) => s.show.quickText) ?? EMPTY_QUICK_TEXT
  const dispatch = useShowStore((s) => s.dispatch)
  const set = (change: Partial<QuickText>) =>
    dispatch({ type: 'SET_QUICK_TEXT', quickText: { ...quick, ...change } })
  const empty = quick.text.trim() === ''
  const toggle = () => {
    if (quick.visible || !empty) set({ visible: !quick.visible })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-xs font-medium tracking-wide text-muted uppercase">
          {t('texts.quick.text')}
        </label>
        <textarea
          id={id}
          rows={3}
          maxLength={MAX_TEXT_LENGTH}
          value={quick.text}
          placeholder={t('texts.quick.placeholder')}
          onChange={(e) => set({ text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              toggle()
            }
          }}
          className="field w-full resize-y px-3 py-2 text-sm"
        />
      </div>
      <FontSelect
        label={t('texts.style.font')}
        value={quick.style.fontId}
        onChange={(fontId) => set({ style: { ...quick.style, fontId } })}
      />
      <div role="group" aria-label={t('texts.style.size')} className="flex gap-1.5">
        {QUICK_TEXT_SIZES.map((size) => {
          const on = quick.style.sizePx === size.px
          return (
            <button
              key={size.key}
              type="button"
              aria-pressed={on}
              onClick={() => set({ style: { ...quick.style, sizePx: size.px } })}
              className={`${SEGMENT} ${
                on
                  ? 'bg-accent/20 text-ink-strong ring-focus'
                  : 'bg-field text-soft ring-edge hover:bg-raised'
              }`}
            >
              {t(`texts.quick.sizes.${size.key}`)}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        aria-pressed={quick.visible}
        aria-keyshortcuts="Control+Enter"
        disabled={!quick.visible && empty}
        onClick={toggle}
        className={`control inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-semibold focus-visible:outline-danger-ink disabled:cursor-not-allowed disabled:opacity-40 ${
          quick.visible
            ? 'bg-tally-tag text-on-signal hover:bg-tally'
            : 'bg-raised text-ink ring-1 ring-stroke hover:bg-hover'
        }`}
      >
        {t('texts.quick.show')}
      </button>
      <p className="text-xs text-muted">{t('texts.quick.hint')}</p>
    </div>
  )
}

/** The quick text, one button away beside the blackout; rose while the players read it. */
export function QuickTextButton() {
  const { t } = useTranslation()
  const visible = useShowStore((s) => s.show.quickText?.visible ?? false)
  return (
    <Popover
      label={t('texts.quick.title')}
      title={t('texts.quick.title')}
      align="start"
      triggerClassName={`${WINDOW_BUTTON} w-9 px-0! ${visible ? 'bg-danger text-on-signal' : OFF}`}
      panelClassName="w-[min(22rem,calc(100vw-2rem))]"
      trigger={<MessageSquareText className="h-4 w-4" aria-hidden="true" />}
    >
      <QuickTextPanel />
    </Popover>
  )
}
