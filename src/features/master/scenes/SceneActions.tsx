import { Copy, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { library } from '@/app/library/library'
import { isEncounter, MAX_SCENE_NAME, type Scene } from '@/domain'
import { Button } from '@/shared/ui/Button'

import { scenePath } from '../shell/sections'

type Props = { scene: Scene; onDeleted: () => void }

/** Two-step deletion. A scene on air stays on the player screen as it was. */
function DeleteSceneButton({ scene, onDeleted }: Props) {
  const { t } = useTranslation()
  const [armed, setArmed] = useState(false)
  if (!armed) {
    return (
      <Button variant="ghost" onClick={() => setArmed(true)} className="hover:text-danger-ink">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t(isEncounter(scene) ? 'encounters.delete' : 'scenes.deleteAction')}
      </Button>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="danger"
        autoFocus
        onClick={() => void library.deleteScene(scene.id).then(onDeleted)}
      >
        {t('library.delete.confirm', { name: scene.name })}
      </Button>
      <Button variant="ghost" onClick={() => setArmed(false)}>
        {t('library.delete.cancel')}
      </Button>
    </div>
  )
}

/** Duplicate and delete, for scenes and encounters alike. A copy opens in its own editor. */
export function SceneActions({ scene, onDeleted }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const duplicate = async () => {
    const name = t('scenes.copyName', { name: scene.name }).slice(0, MAX_SCENE_NAME)
    const copy = await library.duplicateScene(scene.id, name)
    if (copy) void navigate(`${scenePath(copy.id)}?new=1`)
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" onClick={() => void duplicate()}>
        <Copy className="h-4 w-4" aria-hidden="true" />
        {t('scenes.duplicate')}
      </Button>
      <DeleteSceneButton scene={scene} onDeleted={onDeleted} />
    </div>
  )
}
