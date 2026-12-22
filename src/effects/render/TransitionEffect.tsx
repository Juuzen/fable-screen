import { transitionLoader } from '../catalog'
import { FULL_FPS } from './effectsFps'
import { PixelCanvas } from './PixelCanvas'

type Props = {
  name: string
  seed: number
  onDone: () => void
}

/** Covers the stage, then opens it again (see TRANSITION_COVERED_AT). */
export function TransitionEffect({ name, seed, onDone }: Props) {
  const load = transitionLoader(name)
  return load ? <PixelCanvas load={load} fps={FULL_FPS} options={{ seed }} onDone={onDone} /> : null
}
