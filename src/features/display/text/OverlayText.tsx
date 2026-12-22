import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react'

import type { TextAnchor, TextStyle } from '@/domain'

import { anchorFractions, maxTextWidth } from './textBox'
import { useFontFamily } from './useFontFamily'

type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  text: ReactNode
  textStyle: TextStyle
  /** The anchor point, in stage px. */
  position: { x: number; y: number }
  anchor: TextAnchor
  ref?: Ref<HTMLDivElement>
}

/** Outline and shadow scale with the type, so a title and a caption look alike. */
function effects(style: TextStyle): CSSProperties {
  const size = style.sizePx
  const out: CSSProperties = {}
  if (style.outline) {
    // The stroke is centred on the glyph edge: painted under the fill, half of it shows.
    out.WebkitTextStroke = `${Math.max(2, Math.round(size * 0.08))}px rgba(2, 6, 23, 0.9)`
    out.paintOrder = 'stroke fill'
  }
  if (style.shadow) {
    const drop = Math.max(1, Math.round(size * 0.04))
    const blur = Math.max(2, Math.round(size * 0.12))
    out.textShadow = `0 ${drop}px ${blur}px rgba(0, 0, 0, 0.85), 0 0 ${blur * 2}px rgba(0, 0, 0, 0.5)`
  }
  return out
}

/** A text on the 1920×1080 stage, its anchor point on `position`. */
export function OverlayText({ text, textStyle, position, anchor, ref, style, ...rest }: Props) {
  const font = useFontFamily(textStyle.fontId)
  const { fx, fy } = anchorFractions(anchor)
  return (
    <div
      ref={ref}
      {...rest}
      style={{
        position: 'absolute',
        left: position.x,
        top: position.y,
        transform: `translate(${-fx * 100}%, ${-fy * 100}%)`,
        width: 'max-content',
        maxWidth: maxTextWidth(position.x, anchor),
        fontFamily: font.family,
        fontWeight: font.weight,
        fontSize: textStyle.sizePx,
        lineHeight: 1.15,
        color: textStyle.color,
        textAlign: textStyle.align,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        ...effects(textStyle),
        ...style,
      }}
    >
      {text}
    </div>
  )
}
