import { MonitorPlay, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { pruneLayout, type Unit, type UnitId } from '@/domain'
import { BattleScene as BattleStage, SceneEditingContext, ScaledStage } from '@/features/display'
import { Button } from '@/shared/ui/Button'

import { previewBattle, type PreviewScene } from './layout/previewBattle'

/** The encounter's battlefield at a glance, and the way into the live preview. */
export function LayoutSection({
  scene,
  units,
  onOpen,
  onReset,
}: {
  scene: PreviewScene
  units: ReadonlyMap<UnitId, Unit>
  onOpen: () => void
  onReset: () => void
}) {
  const { t } = useTranslation()
  const [armed, setArmed] = useState(false)
  const battle = useMemo(() => previewBattle(scene, units), [scene, units])
  const sprites = battle.combatants.length
  const layout = pruneLayout(scene)
  const customized = Object.values(layout).filter((s) => s.transform || s.depth !== null).length
  return (
    <div className="flex flex-wrap items-start gap-6">
      {/* A shortcut for the pointer; the button next to it is the accessible way in. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onOpen}
        className="group relative w-full max-w-md shrink-0 overflow-hidden rounded-lg ring-1 ring-slate-700 transition-shadow hover:ring-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
      >
        <div aria-hidden="true" className="pointer-events-none">
          <ScaledStage>
            <SceneEditingContext.Provider value={true}>
              <BattleStage battle={battle} />
            </SceneEditingContext.Provider>
          </ScaledStage>
        </div>
      </button>
      <div className="flex min-w-56 flex-1 flex-col gap-3">
        <p className="max-w-prose text-sm text-slate-300">{t('scenes.layout.hint')}</p>
        <p className="text-sm text-slate-400 tabular-nums">
          {sprites === 0
            ? t('scenes.layout.empty')
            : customized === 0
              ? t('scenes.layout.automatic')
              : t('scenes.layout.customized', { count: customized })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={onOpen}>
            <MonitorPlay className="h-4 w-4" aria-hidden="true" />
            {t('scenes.layout.open')}
          </Button>
          {customized > 0 &&
            (armed ? (
              <>
                <Button
                  variant="danger"
                  autoFocus
                  onClick={() => {
                    onReset()
                    setArmed(false)
                  }}
                >
                  {t('scenes.layout.resetConfirm')}
                </Button>
                <Button variant="ghost" onClick={() => setArmed(false)}>
                  {t('scenes.layout.resetCancel')}
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setArmed(true)}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t('scenes.layout.reset')}
              </Button>
            ))}
        </div>
      </div>
    </div>
  )
}
