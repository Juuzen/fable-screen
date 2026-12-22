import type { ComponentProps } from 'react'

import { headingPosition, type LiveHeading } from '@/domain'

import { OverlayText } from './OverlayText'

type Props = Omit<
  ComponentProps<typeof OverlayText>,
  'text' | 'textStyle' | 'position' | 'anchor'
> & { heading: LiveHeading }

/** Title and subtitle as one block, aligned to the side of the screen it sits on. */
export function HeadingText({ heading, ...rest }: Props) {
  const { anchor } = heading.place
  const align = anchor.endsWith('left') ? 'left' : anchor.endsWith('right') ? 'right' : 'center'
  const { fontId, sizePx, color } = heading
  return (
    <OverlayText
      {...rest}
      text={
        <>
          {heading.title.trim() && <div>{heading.title}</div>}
          {heading.subtitle.trim() && (
            <div style={{ fontSize: '0.45em', marginTop: '0.25em' }}>{heading.subtitle}</div>
          )}
        </>
      }
      textStyle={{ fontId, sizePx, color, align, outline: false, shadow: true }}
      position={headingPosition(heading.place)}
      anchor={anchor}
    />
  )
}
