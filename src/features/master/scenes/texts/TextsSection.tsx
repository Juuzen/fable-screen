import { Plus, Timer, Type } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { createTextOverlay, MAX_SCENE_TEXTS, type TextOverlay } from '@/domain'
import { Button } from '@/shared/ui/Button'

import { TextInspector } from './TextInspector'

type Props = {
  sceneId: string
  texts: readonly TextOverlay[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onChange: (texts: TextOverlay[]) => void
}

/**
 * The scene's texts: a list in the order of the Regia's keys 1–9, the way to add one, and
 * the selected one's inspector. They are placed on the stage beside.
 */
export function TextsSection({ sceneId, texts, selectedId, onSelect, onChange }: Props) {
  const { t } = useTranslation()
  const selectedIndex = texts.findIndex((x) => x.id === selectedId)
  const selected = texts[selectedIndex]
  const full = texts.length >= MAX_SCENE_TEXTS

  const add = () => {
    const text = createTextOverlay(crypto.randomUUID(), t('texts.editor.newText'))
    onChange([...texts, text])
    onSelect(text.id)
  }
  const replace = (next: TextOverlay) => onChange(texts.map((x) => (x.id === next.id ? next : x)))
  const remove = (id: string) => {
    const index = texts.findIndex((x) => x.id === id)
    const rest = texts.filter((x) => x.id !== id)
    onChange(rest)
    onSelect(rest[Math.min(index, rest.length - 1)]?.id ?? null)
  }

  return (
    <section
      aria-labelledby={`texts-${sceneId}`}
      className="flex flex-col gap-4 border-t border-slate-800 pt-6"
    >
      <header className="flex flex-wrap items-center gap-3">
        <h3 id={`texts-${sceneId}`} className="font-display text-lg font-semibold tracking-wide">
          {t('texts.editor.title')}
        </h3>
        <Button size="sm" className="ml-auto" disabled={full} onClick={add}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('texts.editor.add')}
        </Button>
      </header>
      <p className="max-w-prose text-sm text-slate-400">
        {full ? t('texts.editor.full', { count: MAX_SCENE_TEXTS }) : t('texts.editor.hint')}
      </p>

      {texts.length > 0 && (
        <ol aria-label={t('texts.editor.list')} className="flex flex-wrap gap-1.5">
          {texts.map((text, i) => {
            const on = text.id === selectedId
            return (
              <li key={text.id} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onSelect(text.id)}
                  className={`inline-flex h-9 max-w-full items-center gap-2 rounded-md px-2.5 text-sm ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
                    on
                      ? 'bg-indigo-500/20 text-white ring-indigo-400'
                      : 'bg-slate-900 text-slate-300 ring-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-400 tabular-nums">{i + 1}</span>
                  <span className="max-w-48 truncate">
                    {text.text.trim() || t('texts.untitled')}
                  </span>
                  {!text.autoShow && (
                    <span className="text-xs text-slate-400">{t('texts.editor.startsHidden')}</span>
                  )}
                  {text.autoHideSeconds !== null && (
                    <Timer
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-label={t('texts.live.autoHide', { seconds: text.autoHideSeconds })}
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ol>
      )}

      {selected ? (
        <TextInspector
          key={selected.id}
          text={selected}
          number={selectedIndex + 1}
          onChange={replace}
          onDelete={() => remove(selected.id)}
        />
      ) : (
        texts.length > 0 && (
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Type className="h-4 w-4" aria-hidden="true" />
            {t('texts.editor.pick')}
          </p>
        )
      )}
    </section>
  )
}
