import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'

const INPUT = 'field h-10 w-full px-3'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string
  ref?: Ref<HTMLInputElement>
}

export function TextField({ label, className = '', ref, ...rest }: TextFieldProps) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-muted uppercase">
        {label}
      </label>
      <input id={id} ref={ref} type="text" className={INPUT} {...rest} />
    </div>
  )
}

type NumberFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange'
> & {
  label: ReactNode
  /** Kept as a string so the user can type freely (empty, partial…). */
  value: string
  onValueChange: (value: string) => void
  hideLabel?: boolean
}

export function NumberField({
  label,
  value,
  onValueChange,
  hideLabel = false,
  className = '',
  ...rest
}: NumberFieldProps) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label
        htmlFor={id}
        className={hideLabel ? 'sr-only' : 'text-xs font-medium tracking-wide text-muted uppercase'}
      >
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className={`${INPUT} tabular-nums`}
        {...rest}
      />
    </div>
  )
}

type ToggleProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  description?: string
  disabled?: boolean
}

/** Accessible switch (role="switch"). */
export function Toggle({ label, checked, onChange, description, disabled }: ToggleProps) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-40 ${
          checked ? 'bg-accent' : 'bg-stroke'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
      <label htmlFor={id} className="flex cursor-pointer flex-col text-sm text-ink-soft">
        {label}
        {description && <span className="text-xs text-muted">{description}</span>}
      </label>
    </div>
  )
}

type SliderProps = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  /** How the value is shown next to the label (and read by screen readers). */
  format?: (value: number) => string
  disabled?: boolean
  className?: string
}

/** Range input with its label and current value. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = String,
  disabled,
  className = '',
}: SliderProps) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-xs font-medium tracking-wide text-muted uppercase">
          {label}
        </label>
        <output htmlFor={id} className="text-sm text-ink-soft tabular-nums">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-6 w-full cursor-pointer accent-accent disabled:opacity-40"
      />
    </div>
  )
}
