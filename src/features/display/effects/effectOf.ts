import {
  BUILTIN_EFFECTS,
  customEffectId,
  isBuiltinEffect,
  readyEffectId,
  type EffectId,
  type EffectRef,
} from '@/domain'
import {
  ACTION_START_MS,
  defaultMotion,
  readyEffect,
  simpleEffect,
  type StudioEffect,
} from '@/effects'

/** Length of the drawings that come with the app, and when the hit lands (0–1 of it). */
const DRAWING_TIMING: Record<EffectId, { durationMs: number; impactAt: number }> = {
  slash: { durationMs: 650, impactAt: 0.45 },
  impact: { durationMs: 600, impactAt: 0.35 },
  fire: { durationMs: 1000, impactAt: 0.5 },
  ice: { durationMs: 1000, impactAt: 0.55 },
  thunder: { durationMs: 800, impactAt: 0.35 },
  light: { durationMs: 1100, impactAt: 0.55 },
  shadow: { durationMs: 1000, impactAt: 0.55 },
}

const DRAWN = new Map<EffectId, StudioEffect>(
  BUILTIN_EFFECTS.map((id) => [id, simpleEffect(id, id, `svg:${id}`, DRAWING_TIMING[id])]),
)

/** An action without a visual effect: just the hit, a beat after the wind-up. */
const NO_EFFECT_MS = 300
export const NO_EFFECT: StudioEffect = {
  ...simpleEffect('none', 'none', 'svg:impact', { durationMs: NO_EFFECT_MS, impactAt: 0.5 }),
  clips: defaultMotion(NO_EFFECT_MS),
  impactMs: ACTION_START_MS + NO_EFFECT_MS / 2,
}

/** The composition behind a reference; one that no longer exists plays like no effect. */
export function effectOf(
  ref: EffectRef | null,
  made: ReadonlyMap<string, StudioEffect>,
): StudioEffect {
  if (!ref) return NO_EFFECT
  if (isBuiltinEffect(ref)) return DRAWN.get(ref) ?? NO_EFFECT
  const ready = readyEffectId(ref)
  return (ready ? readyEffect(ready) : made.get(customEffectId(ref) ?? '')) ?? NO_EFFECT
}

export const hasOwnSounds = (effect: StudioEffect): boolean =>
  effect.clips.some((c) => c.kind === 'sound')
