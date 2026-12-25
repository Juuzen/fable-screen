import {
  Biohazard,
  ChevronsDown,
  FaceAngry,
  LoaderPinwheel,
  Snail,
  Vibrate,
  type LucideIcon,
} from 'lucide-react'

import type { StatusId } from '@/domain'

/**
 * Icon and colour of each status (Tailwind classes): `colour` is the badge background,
 * `textColour` a lighter tint of the same hue (readable on the dark outline) for the floating
 * text announcing it ("Avvelenato!").
 */
export const STATUS_VISUALS: Record<
  StatusId,
  { icon: LucideIcon; colour: string; textColour: string }
> = {
  slow: { icon: Snail, colour: 'bg-status-slow', textColour: 'text-status-slow-ink' },
  dazed: { icon: LoaderPinwheel, colour: 'bg-status-dazed', textColour: 'text-status-dazed-ink' },
  weak: { icon: ChevronsDown, colour: 'bg-status-weak', textColour: 'text-status-weak-ink' },
  shaken: { icon: Vibrate, colour: 'bg-status-shaken', textColour: 'text-status-shaken-ink' },
  enraged: { icon: FaceAngry, colour: 'bg-status-enraged', textColour: 'text-status-enraged-ink' },
  poisoned: {
    icon: Biohazard,
    colour: 'bg-status-poisoned',
    textColour: 'text-status-poisoned-ink',
  },
}
