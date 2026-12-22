/** Props every effect receives. Coordinates are local: (0, 0) is the target's centre. */
export type DrawingProps = {
  /** Total length of the effect, in seconds. */
  duration: number
  /** Distance from the top of the stage to the target's centre (for effects from the sky). */
  fromSky: number
}

/** Effects draw in a 400×400 box centred on the target. */
export const DRAWING_BOX = 400
