import { ArrowLeft, Clapperboard, Swords } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { useAreas } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import { useLiveQuery } from '@/app/library/liveQuery'
import type { Scene } from '@/domain'

import { SELECT } from '../action/pickers'
import { sectionPath } from '../shell/sections'
import { NO_AREA } from '../stage/regiaModel'
import { useRegia } from '../stage/regiaStore'
import { NarrativeSceneEditor } from './NarrativeSceneEditor'
import { EncounterEditor } from './EncounterEditor'

/** Which area the scene belongs to; changing it moves the scene to the end of that area. */
function AreaSelect({ scene }: { scene: Scene }) {
  const { t } = useTranslation()
  const id = useId()
  const areas = useAreas()
  const reveal = useRegia((s) => s.reveal)
  if (!areas) return null
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-slate-400">
        {t('sceneEditor.area')}
      </label>
      <select
        id={id}
        className={`${SELECT} w-auto max-w-64`}
        value={scene.areaId ?? NO_AREA}
        onChange={(e) => {
          const areaId = e.target.value
          void library
            .moveScene(scene.id, areaId === NO_AREA ? null : areaId, Number.MAX_SAFE_INTEGER)
            .then(() => reveal(areaId, scene.id))
        }}
      >
        <option value={NO_AREA}>{t('stage.areas.none')}</option>
        {areas.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </div>
  )
}

/**
 * One scene of the Regia, on its own page: the narrative editor (picture, transition) or the
 * encounter editor (party, enemies, ambience, layout).
 */
export function SceneEditorPage() {
  const { t } = useTranslation()
  const { sceneId = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // undefined while loading, null when there is no such scene (deleted, old link).
  const scene = useLiveQuery(
    async () => (await library.getScene(sceneId)) ?? null,
    `scene:${sceneId}`,
  )
  const reveal = useRegia((s) => s.reveal)
  const isNew = params.get('new') === '1'

  if (scene === undefined) return null

  const back = () => {
    if (scene) reveal(scene.areaId ?? NO_AREA, scene.id)
  }
  // An encounter goes back to its own section, a scene to the Regia with it selected.
  const home = sectionPath(scene?.kind === 'battle' ? 'encounters' : 'stage')

  return (
    <section aria-labelledby="scene-editor-title" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link
          to={home}
          onClick={back}
          className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t(scene?.kind === 'battle' ? 'encounters.back' : 'sceneEditor.back')}
        </Link>
        <h2
          id="scene-editor-title"
          className="font-heading flex items-center gap-2 text-2xl font-bold tracking-wide"
        >
          {scene?.kind === 'battle' ? (
            <Swords className="h-5 w-5 text-indigo-300" aria-hidden="true" />
          ) : (
            <Clapperboard className="h-5 w-5 text-indigo-300" aria-hidden="true" />
          )}
          {scene?.kind === 'battle'
            ? t('sceneEditor.titleBattle')
            : t('sceneEditor.titleNarrative')}
        </h2>
        {scene && <AreaSelect scene={scene} />}
      </header>

      {scene === null ? (
        <p className="text-sm text-slate-400">{t('sceneEditor.missing')}</p>
      ) : scene.kind === 'narrative' ? (
        <NarrativeSceneEditor
          key={scene.id}
          scene={scene}
          autoFocusName={isNew}
          onDeleted={() => void navigate(home)}
        />
      ) : (
        <EncounterEditor
          key={scene.id}
          scene={scene}
          autoFocusName={isNew}
          onDeleted={() => void navigate(home)}
          onLoaded={(missing) =>
            void navigate(sectionPath('battle'), { state: { loadedScene: scene.name, missing } })
          }
        />
      )}
    </section>
  )
}
