import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AssetResolverProvider } from '@/app/assets/AssetResolverProvider'
import { BUILTIN_EFFECTS, type EffectRef } from '@/domain'
import { simpleEffect } from '@/effects'

import { useChoreoStore, type Acting, type Stage } from '../choreography/choreoStore'
import { demoBattle } from '../demo/demoBattle'
import { BattleScene } from '../scene/BattleScene'
import { effectOf } from './effectOf'
import { planAction } from './planAction'

const flame = simpleEffect('flame', 'Fiamma', 'video:flame-video', {
  durationMs: 1200,
  impactAt: 0.4,
})

function stage(effect: EffectRef | null, atMs = 700, patch: Partial<Stage> = {}): Stage {
  const plan = planAction(
    { actorId: 'a1', targetIds: ['e1', 'e2'] },
    effectOf(effect, new Map([['flame', flame]])),
    demoBattle,
  )
  const acting: Acting = { forward: true, casting: false, stepMs: 280 }
  return {
    runId: 1,
    actorId: 'a1',
    name: 'Palla di fuoco',
    plan,
    clock: { now: () => atMs },
    acting,
    standing: new Set(),
    ...patch,
  }
}
const show = (next: Stage | null) => act(() => useChoreoStore.getState().setStage(next))

describe('action sequence on the scene', () => {
  afterEach(() => useChoreoStore.setState({ stage: null }))

  it("plays an effect's video on every target", () => {
    const { container } = render(
      <AssetResolverProvider resolver={(id) => ({ url: `blob:${id}`, kind: 'video' })}>
        <BattleScene battle={demoBattle} />
      </AssetResolverProvider>,
    )
    show(stage('custom:flame'))
    const videos = container.querySelectorAll('[data-testid="effect-player"] video')
    expect([...videos].map((v) => v.getAttribute('src'))).toEqual([
      'blob:flame-video',
      'blob:flame-video',
    ])
  })

  it.each(BUILTIN_EFFECTS)('draws the "%s" effect on every target', (effect) => {
    const { container } = render(<BattleScene battle={demoBattle} />)
    show(stage(effect))
    expect(container.querySelectorAll(`[data-source="svg:${effect}"]`)).toHaveLength(2)
  })

  it('draws nothing without a visual effect, but keeps the banner', () => {
    render(<BattleScene battle={demoBattle} />)
    show(stage(null))
    expect(screen.queryByTestId('effect-player')).not.toBeInTheDocument()
    expect(screen.getByTestId('action-banner')).toHaveTextContent('Palla di fuoco')
  })

  it('shows no picture before its time', () => {
    render(<BattleScene battle={demoBattle} />)
    show(stage('fire', 100))
    expect(screen.getByTestId('effect-player')).toBeEmptyDOMElement()
  })

  it('shows no banner when the action has no name', async () => {
    render(<BattleScene battle={demoBattle} />)
    show(stage('slash'))
    show(stage('slash', 700, { name: '', runId: 2 }))
    // The banner leaves with a short exit animation.
    await waitFor(() => expect(screen.queryByTestId('action-banner')).not.toBeInTheDocument())
  })

  it('moves the enemy band aside while an action plays, and brings it back after', () => {
    const { container } = render(<BattleScene battle={demoBattle} />) // demo: band shown manually
    // Queried by attribute: an aria-hidden region is (correctly) not exposed by role.
    const band = () => container.querySelector('section[aria-label="Nemici"]')
    expect(band()).toHaveAttribute('data-visible', 'true')
    show(stage('slash'))
    expect(band()).toHaveAttribute('data-visible', 'false')
    show(null)
    expect(band()).toHaveAttribute('data-visible', 'true')
  })

  it('marks the actor (and only it) with what it does, and glows while casting', () => {
    render(<BattleScene battle={demoBattle} />)
    show(stage('fire', 300, { acting: { forward: true, casting: true, stepMs: 280 } }))
    expect(screen.getByTestId('sprite-a1')).toHaveAttribute('data-acting', 'cast')
    expect(screen.getByTestId('sprite-e1')).not.toHaveAttribute('data-acting')
    expect(screen.getByTestId('cast-glow')).toBeInTheDocument()
  })

  it('keeps up who is at 0 HP until the last blow has landed', () => {
    const down = {
      ...demoBattle,
      combatants: demoBattle.combatants.map((c) => (c.id === 'a1' ? { ...c, hp: 0 } : c)),
    }
    render(<BattleScene battle={down} />)
    show(stage('fire', 700, { standing: new Set(['a1']) }))
    expect(screen.getByTestId('party-slot-a1')).not.toHaveAttribute('data-state', 'ko')
    show(null)
    expect(screen.getByTestId('party-slot-a1')).toHaveAttribute('data-state', 'ko')
  })
})
