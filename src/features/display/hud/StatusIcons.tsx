import { useTranslation } from 'react-i18next'

import { sortStatuses, STATUS_TIER, type StatusId } from '@/domain'
import { useTheme } from '@/shared/theme/themeStore'
import { PixelIcon } from '@/shared/ui/PixelIcon'

import { STATUS_VISUALS } from './statusVisuals'

export function StatusIcon({ status, size }: { status: StatusId; size: number }) {
  const { t } = useTranslation()
  const { icon: Icon, colour } = STATUS_VISUALS[status]
  const pixel = useTheme((theme) => theme.finish === 'pixel')
  const label = t(`status.${status}`)
  const drawing = {
    className: 'relative text-on-signal',
    style: { width: size * 0.6, height: size * 0.6 },
  }
  const major = STATUS_TIER[status] === 'major'

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-status={status}
      className="relative inline-flex shrink-0 items-center justify-center drop-shadow-[0_2px_2px_rgba(0,0,0,.6)]"
      style={{ width: size, height: size }}
    >
      {/* Basic statuses sit in a circle, major ones in a diamond. */}
      <span
        className={`absolute ring-2 ring-white/80 ${colour} ${
          major ? 'inset-[12%] rotate-45 rounded-[3px]' : 'inset-0 rounded-full'
        }`}
      />
      {pixel ? (
        <PixelIcon name={status} {...drawing} />
      ) : (
        <Icon aria-hidden="true" strokeWidth={2.5} {...drawing} />
      )}
    </span>
  )
}

/** Status icons on a single row, in canonical order. */
export function StatusIcons({ statuses, size = 24 }: { statuses: StatusId[]; size?: number }) {
  if (statuses.length === 0) return null
  return (
    <span
      className="inline-flex items-center"
      // Spacing scales with icon size (≈8px at 26px) so icons never look cramped.
      style={{ gap: Math.round(size * 0.3) }}
      data-testid="status-icons"
    >
      {sortStatuses(statuses).map((s) => (
        <StatusIcon key={s} status={s} size={size} />
      ))}
    </span>
  )
}
