import { AnimatePresence } from 'motion/react'
import { useMemo } from 'react'

import { combatantsOnSide, type BattleState, type Combatant, type Side } from '@/domain'

import { ActionBanner } from '../effects/ActionBanner'
import { EffectLayer } from '../effects/EffectLayer'
import { OutcomeBanner } from '../effects/OutcomeBanner'
import { FloatingTextLayer, type Anchor } from '../fx/FloatingTextLayer'
import { EnemyInfoWindow } from '../hud/EnemyInfoWindow'
import { HUD_MARGIN } from '../hud/hudLayout'
import { PartyPanel } from '../hud/PartyPanel'
import { useEnemyPanelVisibility } from '../hud/useEnemyPanelVisibility'
import { Backdrop } from './Backdrop'
import { CombatantSprite } from './CombatantSprite'
import { entranceDelay } from './entrance'
import { resolveSlots, type Slot } from './formation'
import { NameplateLayer } from './NameplateLayer'
import { SPRITE_BOX } from './spriteBox'

function SideFormation({ combatants, slots }: { combatants: Combatant[]; slots: Slot[] }) {
  return (
    <AnimatePresence>
      {combatants.map((c, i) => (
        <CombatantSprite
          key={c.id}
          combatant={c}
          slot={slots[i]!}
          entranceDelay={entranceDelay(i)}
        />
      ))}
    </AnimatePresence>
  )
}

/** Where floating combat text appears: a bit above the middle of each sprite. */
function anchorsOf(groups: [Combatant[], Slot[]][], heightRatio = 0.55): Map<string, Anchor> {
  const anchors = new Map<string, Anchor>()
  for (const [combatants, slots] of groups) {
    combatants.forEach((c, i) => {
      const slot = slots[i]
      if (slot) {
        anchors.set(c.id, { x: slot.x, y: slot.y - SPRITE_BOX.height * slot.scale * heightRatio })
      }
    })
  }
  return anchors
}

function sideLayout(battle: BattleState, side: Side) {
  const combatants = combatantsOnSide(battle, side)
  return { combatants, slots: resolveSlots(combatants, side) }
}

/**
 * The whole player-facing scene, in 1920×1080 stage coordinates. Purely presentational.
 * `hud: false` hides the party column and the enemy window (the layout editor's toggle).
 */
export function BattleScene({ battle, hud = true }: { battle: BattleState; hud?: boolean }) {
  const enemySide = useMemo(() => sideLayout(battle, 'enemy'), [battle])
  const allySide = useMemo(() => sideLayout(battle, 'ally'), [battle])
  const anchors = useMemo(
    () =>
      anchorsOf([
        [enemySide.combatants, enemySide.slots],
        [allySide.combatants, allySide.slots],
      ]),
    [enemySide, allySide],
  )
  // Effects are centred on the body, a bit lower than the floating texts.
  const centres = useMemo(
    () =>
      anchorsOf(
        [
          [enemySide.combatants, enemySide.slots],
          [allySide.combatants, allySide.slots],
        ],
        0.45,
      ),
    [enemySide, allySide],
  )
  // The enemy column sits on the left, clear of the action banner: it stays up during actions,
  // so the players see the enemies' gauges move on impact.
  const enemyPanelVisible = useEnemyPanelVisibility(battle)
  const enemies = enemySide.combatants
  const allies = allySide.combatants

  return (
    <div className="absolute inset-0">
      <Backdrop assetId={battle.backgroundAssetId} />

      {/* Own stacking context: depth layers may use any z-index without passing the HUD. */}
      <div className="absolute inset-0 isolate">
        <SideFormation combatants={enemies} slots={enemySide.slots} />
        <SideFormation combatants={allies} slots={allySide.slots} />
      </div>

      <NameplateLayer enemies={enemies} slots={enemySide.slots} />
      <EffectLayer centres={centres} />
      <FloatingTextLayer anchors={anchors} />
      <ActionBanner />

      {hud && enemies.length > 0 && (
        <EnemyInfoWindow
          enemies={enemies}
          presentation={battle.presentation}
          visible={enemyPanelVisible}
        />
      )}

      {hud && allies.length > 0 && (
        <div
          className="absolute top-1/2 -translate-y-1/2"
          style={{ right: HUD_MARGIN, zIndex: 1400 }}
        >
          <PartyPanel allies={allies} />
        </div>
      )}

      <OutcomeBanner outcome={battle.outcome} />
    </div>
  )
}
