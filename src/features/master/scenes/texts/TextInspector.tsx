import { AlignCenter, AlignLeft, AlignRight, Trash2 } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import {
  MAX_TEXT_LENGTH,
  MAX_TEXT_SIZE,
  MIN_TEXT_SIZE,
  TEXT_ALIGNS,
  type TextOverlay,
  type TextStyle,
} from '@/domain'
import { anchorForAlign } from '@/features/display'
import { Button } from '@/shared/ui/Button'
import { Slider, Toggle } from '@/shared/ui/fields'

import { SELECT } from '../../action/pickers'
import { FontSelect } from '../../fonts/FontSelect'
import { sectionPath } from '../../shell/sections'
import { AUTO_HIDE_CHOICES } from './textPlacement'

const LABEL = 'text-xs font-medium tracking-wide text-slate-400 uppercase'
const ALIGN_ICONS = { left: AlignLeft, center: AlignCenter, right: AlignRight } as const
/** The slider's range: the schema allows more, typed values outside it stay as they are. */
const SIZE_RANGE = { min: Math.max(MIN_TEXT_SIZE, 16), max: Math.min(MAX_TEXT_SIZE, 240) }
const NEVER = ''

type Props = {
  text: TextOverlay
  number: number
  onChange: (text: TextOverlay) => void
  onDelete: () => void
}

/** Everything about one text: its words, its look, and when it shows and hides. */
export function TextInspector({ text, number, onChange, onDelete }: Props) {
  const { t } = useTranslation()
  const ids = { text: useId(), color: useId(), hide: useId() }
  const setStyle = (changes: Partial<TextStyle>) =>
    onChange({ ...text, style: { ...text.style, ...changes } })

  return (
    <section
      aria-label={t('texts.editor.inspector', { number })}
      className="flex flex-col gap-5 rounded-lg bg-slate-900/60 p-4 ring-1 ring-slate-800"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.text} className={LABEL}>
          {t('texts.editor.text')}
        </label>
        <textarea
          id={ids.text}
          rows={2}
          maxLength={MAX_TEXT_LENGTH}
          value={text.text}
          placeholder={t('texts.editor.placeholder')}
          onChange={(e) => onChange({ ...text, text: e.target.value })}
          className="w-full resize-y rounded-md border border-slate-600 bg-slate-950 px-3 py-2 text-slate-100 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <FontSelect
            label={t('texts.style.font')}
            value={text.style.fontId}
            onChange={(fontId) => setStyle({ fontId })}
          />
          <Link
            to={sectionPath('fonts')}
            className="self-start text-xs text-indigo-300 underline-offset-2 hover:underline"
          >
            {t('texts.editor.manageFonts')}
          </Link>
        </div>
        <Slider
          label={t('texts.style.size')}
          value={text.style.sizePx}
          min={SIZE_RANGE.min}
          max={SIZE_RANGE.max}
          step={2}
          format={(px) => t('texts.style.px', { px })}
          onChange={(sizePx) => setStyle({ sizePx })}
        />
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.color} className={LABEL}>
            {t('texts.style.color')}
          </label>
          <div className="flex items-center gap-2">
            <input
              id={ids.color}
              type="color"
              value={text.style.color}
              onChange={(e) => setStyle({ color: e.target.value })}
              className="h-10 w-12 cursor-pointer rounded-md border border-slate-600 bg-slate-950 p-1"
            />
            <span className="font-mono text-xs text-slate-400 uppercase">{text.style.color}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <span id={`${ids.text}-align`} className={LABEL}>
            {t('texts.style.align')}
          </span>
          <div role="group" aria-labelledby={`${ids.text}-align`} className="flex gap-1">
            {TEXT_ALIGNS.map((align) => {
              const Icon = ALIGN_ICONS[align]
              const on = text.style.align === align
              return (
                <button
                  key={align}
                  type="button"
                  aria-pressed={on}
                  aria-label={t(`texts.style.aligns.${align}`)}
                  title={t(`texts.style.aligns.${align}`)}
                  onClick={() =>
                    onChange({
                      ...text,
                      style: { ...text.style, align },
                      anchor: anchorForAlign(text.anchor, align),
                    })
                  }
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-md ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
                    on
                      ? 'bg-indigo-500/20 text-white ring-indigo-400'
                      : 'bg-slate-950 text-slate-300 ring-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex flex-col gap-3 pb-1">
          <Toggle
            label={t('texts.style.outline')}
            checked={text.style.outline}
            onChange={(outline) => setStyle({ outline })}
          />
          <Toggle
            label={t('texts.style.shadow')}
            checked={text.style.shadow}
            onChange={(shadow) => setStyle({ shadow })}
          />
        </div>
      </div>

      <div className="grid items-start gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
        <Toggle
          label={t('texts.editor.autoShow')}
          description={t('texts.editor.autoShowHint')}
          checked={text.autoShow}
          onChange={(autoShow) => onChange({ ...text, autoShow })}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.hide} className={LABEL}>
            {t('texts.editor.autoHide')}
          </label>
          <select
            id={ids.hide}
            className={SELECT}
            value={text.autoHideSeconds === null ? NEVER : String(text.autoHideSeconds)}
            onChange={(e) =>
              onChange({
                ...text,
                autoHideSeconds: e.target.value === NEVER ? null : Number(e.target.value),
              })
            }
          >
            <option value={NEVER}>{t('texts.editor.autoHideNever')}</option>
            {[...new Set([...AUTO_HIDE_CHOICES, text.autoHideSeconds ?? 3])]
              .sort((a, b) => a - b)
              .map((s) => (
                <option key={s} value={String(s)}>
                  {t('texts.editor.autoHideAfter', { seconds: s })}
                </option>
              ))}
          </select>
        </div>
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="self-start hover:text-rose-300"
        onClick={onDelete}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t('texts.editor.delete')}
      </Button>
    </section>
  )
}
