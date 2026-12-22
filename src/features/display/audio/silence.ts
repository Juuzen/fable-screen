import type { ShowState } from '@/domain'

/** The blackout takes the background sound with it only when the GM asked for it. */
export const isSilenced = (show: ShowState | null) =>
  (show?.blackout.on ?? false) && (show?.blackout.withAudio ?? false)
