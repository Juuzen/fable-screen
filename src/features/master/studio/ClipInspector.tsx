import { Copy, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import {
  clampTime,
  CLIP_SPOTS,
  MAX_CLIP_SCALE,
  MIN_CLIP_SCALE,
  parseSource,
  pixelEffect,
  type Clip,
  type ClipSpot,
  type SoundClip,
  type VisualClip,
} from '@/effects'
import { Button } from '@/shared/ui/Button'
import { Slider, Toggle } from '@/shared/ui/fields'

import { SELECT } from '../action/pickers'
import { AssetPicker } from '../assets/AssetPicker'
import { shiftHue } from './color'
import { useClipName } from './effectNames'
import { clampLength } from './studioModel'

const LABEL = 'text-xs font-medium tracking-wide text-slate-400 uppercase'
const percent = (v: number) => `${v}%`

type Patch = Partial<Omit<VisualClip, 'id' | 'kind'>> & { volume?: number; assetId?: string }

type Props = {
  clip: Clip | null
  onPatch: (patch: Patch) => void
  onReplace: () => void
  onDuplicate: () => void
  onRemove: () => void
}

/** Everything about the clip chosen in the timeline. */
export function ClipInspector({ clip, onPatch, onReplace, onDuplicate, onRemove }: Props) {
  const { t } = useTranslation()
  const nameOf = useClipName()
  if (!clip) return <p className="text-sm text-slate-400">{t('studio.clip.none')}</p>
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display min-w-0 truncate text-lg font-semibold text-slate-100">
          {nameOf(clip)}
        </h3>
        {clip.kind === 'visual' && (
          <Button size="sm" onClick={onReplace}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t('studio.clip.replace')}
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SecondsField
          label={t('studio.clip.start')}
          ms={clip.startMs}
          onChange={(ms) => onPatch({ startMs: clampTime(ms) })}
        />
        {clip.kind !== 'sound' && (
          <SecondsField
            label={t('studio.clip.duration')}
            ms={clip.durationMs}
            onChange={(ms) => onPatch({ durationMs: clampLength(clip.startMs, ms) })}
          />
        )}
      </div>
      {clip.kind === 'visual' && <VisualFields clip={clip} onPatch={onPatch} />}
      {clip.kind === 'sound' && <SoundFields clip={clip} onPatch={onPatch} />}
      <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
        {clip.kind !== 'motion' && (
          <Button size="sm" onClick={onDuplicate}>
            <Copy className="h-4 w-4" aria-hidden="true" />
            {t('studio.clip.duplicate')}
          </Button>
        )}
        <Button size="sm" variant="ghost" className="hover:text-rose-300" onClick={onRemove}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {t('studio.clip.remove')}
        </Button>
      </div>
    </div>
  )
}

/** A time typed in seconds; it is taken as soon as it is a number. */
function SecondsField({
  label,
  ms,
  onChange,
}: {
  label: string
  ms: number
  onChange: (ms: number) => void
}) {
  const id = useId()
  // What is being typed, until the field is left: "1." must not turn into "1".
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={0}
        step={0.05}
        value={typed ?? (ms / 1000).toFixed(2)}
        onBlur={() => setTyped(null)}
        onChange={(e) => {
          setTyped(e.target.value)
          const next = Number.parseFloat(e.target.value)
          if (Number.isFinite(next)) onChange(next * 1000)
        }}
        className="h-10 w-full rounded-md border border-slate-600 bg-slate-950 px-3 text-slate-100 tabular-nums focus:border-indigo-400 focus:outline-none"
      />
    </div>
  )
}

function SpotSelect<T extends ClipSpot>({
  value,
  spots,
  onChange,
}: {
  value: T
  spots: readonly T[]
  onChange: (spot: T) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={LABEL}>
        {t('studio.clip.spot')}
      </label>
      <select
        id={id}
        className={SELECT}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {spots.map((spot) => (
          <option key={spot} value={spot}>
            {t(`studio.spots.${spot as ClipSpot}`)}
          </option>
        ))}
      </select>
    </div>
  )
}

function VisualFields({ clip, onPatch }: { clip: VisualClip; onPatch: Props['onPatch'] }) {
  const { t } = useTranslation()
  const { kind, name } = parseSource(clip.source)
  if (kind === 'field') {
    return (
      <>
        {name === 'shake' ? (
          <Slider
            label={t('studio.clip.strength')}
            min={10}
            max={300}
            step={10}
            value={Math.round(clip.scale * 100)}
            onChange={(v) => onPatch({ scale: v / 100 })}
            format={percent}
          />
        ) : (
          <Slider
            label={t('studio.clip.strength')}
            min={5}
            max={100}
            step={5}
            value={clip.opacity}
            onChange={(opacity) => onPatch({ opacity })}
            format={percent}
          />
        )}
        {name !== 'shake' && (
          <Shades
            colors={clip.palette ?? [name === 'flash' ? '#ffffff' : '#02010a']}
            label={() => t('studio.clip.color')}
            onChange={(palette) => onPatch({ palette })}
          />
        )}
      </>
    )
  }
  return (
    <>
      <SpotSelect value={clip.spot} spots={CLIP_SPOTS} onChange={(spot) => onPatch({ spot })} />
      <Slider
        label={t('studio.clip.scale')}
        min={MIN_CLIP_SCALE * 100}
        max={MAX_CLIP_SCALE * 100}
        step={5}
        value={Math.round(clip.scale * 100)}
        onChange={(v) => onPatch({ scale: v / 100 })}
        format={percent}
      />
      <div className="grid grid-cols-2 gap-3" title={t('studio.clip.xHint')}>
        <Slider
          label={t('studio.clip.x')}
          min={-800}
          max={800}
          step={10}
          value={clip.x}
          onChange={(x) => onPatch({ x })}
        />
        <Slider
          label={t('studio.clip.y')}
          min={-600}
          max={600}
          step={10}
          value={clip.y}
          onChange={(y) => onPatch({ y })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Slider
          label={t('studio.clip.rotation')}
          min={-180}
          max={180}
          step={5}
          value={clip.rotation}
          onChange={(rotation) => onPatch({ rotation })}
          format={(v) => `${v}°`}
        />
        <Slider
          label={t('studio.clip.opacity')}
          min={5}
          max={100}
          step={5}
          value={clip.opacity}
          onChange={(opacity) => onPatch({ opacity })}
          format={percent}
        />
      </div>
      <Toggle
        label={t('studio.clip.flip')}
        checked={clip.flip}
        onChange={(flip) => onPatch({ flip })}
      />
      {kind === 'px' && <PaletteFields clip={clip} name={name} onPatch={onPatch} />}
    </>
  )
}

const HUES = Array.from({ length: 35 }, (_, i) => (i + 1) * 10)

function PaletteFields({
  clip,
  name,
  onPatch,
}: {
  clip: VisualClip
  name: string
  onPatch: Props['onPatch']
}) {
  const { t } = useTranslation()
  const own = pixelEffect(name)?.palette
  if (!own) return null
  const turned = (degrees: number) => own.map((color) => shiftHue(color, degrees))
  // Colours touched one by one are no longer a turn of the wheel: back to 0.
  const hue = HUES.find((degrees) => clip.palette?.join() === turned(degrees).join()) ?? 0
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className={`mb-2 ${LABEL}`}>{t('studio.clip.palette')}</legend>
      <Slider
        label={t('studio.clip.hue')}
        min={0}
        max={350}
        step={10}
        value={hue}
        onChange={(degrees) => onPatch({ palette: degrees === 0 ? null : turned(degrees) })}
        format={(v) => `${v}°`}
      />
      <Shades
        colors={clip.palette ?? own}
        label={(n) => t('studio.clip.shade', { n })}
        onChange={(palette) => onPatch({ palette })}
      />
      <Button
        size="sm"
        variant="ghost"
        className="self-start"
        disabled={clip.palette === null}
        onClick={() => onPatch({ palette: null })}
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {t('studio.clip.paletteReset')}
      </Button>
    </fieldset>
  )
}

function Shades({
  colors,
  label,
  onChange,
}: {
  colors: readonly string[]
  label: (n: number) => string
  onChange: (colors: string[]) => void
}): ReactNode {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colors.map((color, i) => (
        <input
          key={i}
          type="color"
          aria-label={label(i + 1)}
          title={label(i + 1)}
          value={color}
          onChange={(e) => onChange(colors.map((c, n) => (n === i ? e.target.value : c)))}
          className="h-8 w-8 cursor-pointer rounded border border-slate-600 bg-slate-950 p-0.5 focus-visible:outline-2 focus-visible:outline-indigo-400"
        />
      ))}
    </div>
  )
}

function SoundFields({ clip, onPatch }: { clip: SoundClip; onPatch: Props['onPatch'] }) {
  const { t } = useTranslation()
  return (
    <>
      <AssetPicker
        role="sfx"
        size="sm"
        label={t('studio.clip.source')}
        value={clip.assetId}
        removable={false}
        onChange={(assetId) => assetId && onPatch({ assetId })}
      />
      <SpotSelect
        value={clip.spot}
        spots={['actor', 'target'] as const}
        onChange={(spot) => onPatch({ spot })}
      />
      <Slider
        label={t('studio.clip.volume')}
        min={0}
        max={100}
        step={5}
        value={clip.volume}
        onChange={(volume) => onPatch({ volume })}
        format={percent}
      />
    </>
  )
}
