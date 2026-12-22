import { useContext } from 'react'

import { ambienceLoader } from '../catalog'
import { EffectsFpsContext } from './effectsFps'
import { PixelCanvas } from './PixelCanvas'

/** Darker toward the edges: a gradient, smoother than anything drawn in pixels. */
function Vignette() {
  return (
    <div
      className="absolute inset-0"
      style={{
        background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0, 0, 0, 0.85) 105%)',
      }}
    />
  )
}

/** A looping effect over the whole stage, by name; nothing for a name that does not exist. */
export function AmbientEffect({ name }: { name: string }) {
  const fps = useContext(EffectsFpsContext)
  if (name === 'vignette') return <Vignette />
  const load = ambienceLoader(name)
  return load ? <PixelCanvas load={load} fps={fps} /> : null
}
