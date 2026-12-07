import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { library } from '@/app/library/library'
import type { Scene } from '@/domain'
import { Button } from '@/shared/ui/Button'

/** Two-step deletion of a scene. A scene on air stays on the player screen as it was. */
export function DeleteSceneButton({ scene, onDeleted }: { scene: Scene; onDeleted: () => void }) {
  const { t } = useTranslation()
  const [armed, setArmed] = useState(false)
  if (!armed) {
    return (
      <Button variant="ghost" onClick={() => setArmed(true)} className="hover:text-rose-300">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t('scenes.deleteAction')}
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
