import type { SVGProps } from 'react'

import { PIXEL_ICONS, type PixelIconName } from './pixelIcons'

/** An icon of the pixel finish, in the colour of the text. Sharp when a square is a whole number of pixels. */
export function PixelIcon({ name, ...svg }: { name: PixelIconName } & SVGProps<SVGSVGElement>) {
  const rows: readonly string[] = PIXEL_ICONS[name]
  const runs = rows.flatMap((row, y) =>
    [...row.matchAll(/#+/g)].map(
      ({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`,
    ),
  )
  return (
    <svg
      viewBox={`0 0 ${rows[0]?.length} ${rows.length}`}
      shapeRendering="crispEdges"
      fill="currentColor"
      aria-hidden="true"
      {...svg}
    >
      <path d={runs.join('')} />
    </svg>
  )
}
