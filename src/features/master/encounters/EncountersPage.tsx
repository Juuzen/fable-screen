import { Plus, Swords } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { useAreas, useEncounters } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { createEncounter } from '@/domain'
import { Button } from '@/shared/ui/Button'

import { AssetThumb } from '../assets/AssetThumb'
import { LoadSceneButton } from '../scenes/LoadSceneButton'
import { scenePath, sectionPath } from '../shell/sections'

/** Every encounter, whatever its area: where the GM prepares them. */
export function EncountersPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const encounters = useEncounters()
  const areaName = new Map((useAreas() ?? []).map((a) => [a.id, a.name]))
  const [busy, setBusy] = useState(false)

  const create = async () => {
    setBusy(true)
    const id = crypto.randomUUID()
    await library.addScene(createEncounter(id, t('stage.scenes.newBattle')), null)
    void navigate(`${scenePath(id)}?new=1`)
  }

  if (!encounters) return null
  return (
    <section
      aria-labelledby="encounters-title"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2
            id="encounters-title"
            className="font-display text-3xl font-bold tracking-wide text-white"
          >
            {t('master.nav.encounters')}
          </h2>
          <p className="max-w-prose text-sm text-slate-400">{t('encounters.intro')}</p>
        </div>
        <Button variant="primary" disabled={busy} onClick={() => void create()}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('stage.scenes.newBattle')}
        </Button>
      </header>
      {encounters.length === 0 ? (
        <p className="max-w-prose rounded-lg border border-dashed border-slate-700 px-5 py-8 text-sm text-slate-300">
          {t('encounters.empty')}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-800">
          {encounters.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-4 py-3">
              <span className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-950 ring-1 ring-white/10">
                {e.backgroundAssetId ? (
                  <AssetThumb assetId={e.backgroundAssetId} fit="cover" />
                ) : (
                  <Swords className="h-5 w-5 text-slate-600" aria-hidden="true" />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link
                  to={scenePath(e.id)}
                  className="font-display truncate text-lg font-semibold tracking-wide text-slate-50 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
                >
                  {e.name}
                </Link>
                <span className="truncate text-sm text-slate-400 tabular-nums">
                  {t('scenes.summary', {
                    party: e.partyUnitIds.length,
                    enemies: e.enemies.reduce((sum, enemy) => sum + enemy.count, 0),
                  })}
                  {' · '}
                  {(e.areaId && areaName.get(e.areaId)) ?? t('stage.areas.none')}
                </span>
              </div>
              <LoadSceneButton
                scene={e}
                variant="secondary"
                label={t('stage.preview.prepare')}
                onLoaded={(missing) =>
                  void navigate(sectionPath('battle'), {
                    state: { loadedScene: e.name, missing },
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
