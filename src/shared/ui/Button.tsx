import type { ButtonHTMLAttributes, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost'
type Size = 'sm' | 'md'

const VARIANTS: Record<Variant, string> = {
  primary: 'relief bg-command text-on-command hover:bg-command-hover focus-visible:outline-focus',
  secondary:
    'relief bg-raised text-ink ring-1 ring-stroke hover:bg-hover focus-visible:outline-muted',
  danger:
    'relief bg-danger text-on-signal hover:bg-danger-hover focus-visible:outline-danger-focus',
  success:
    'relief bg-success text-on-signal hover:bg-success-hover focus-visible:outline-success-focus',
  ghost: 'text-soft hover:bg-raised hover:text-ink-strong focus-visible:outline-muted',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-sm',
  md: 'h-10 px-4 text-sm',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: Props) {
  return (
    <button
      type={type}
      className={`control inline-flex shrink-0 items-center justify-center gap-1.5 font-medium disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    />
  )
}
