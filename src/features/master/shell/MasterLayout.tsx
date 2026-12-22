import { Outlet, useMatch } from 'react-router'

import { usePartyWriteBack } from '@/app/library/hooks'
import { useBattleShowLink } from '@/app/show/battleLink'
import { useIntroTimer } from '@/app/show/introTimer'
import { useLiveSceneRefresh } from '@/app/show/liveScene'
import { useTextAutoHide } from '@/app/show/textAutoHide'

import { FloatingPreview } from '../preview/FloatingPreview'
import { useMasterSync } from '../useMasterSync'
import { CommandStrip } from './CommandStrip'
import { MasterSidebar } from './MasterSidebar'
import { useSectionShortcuts } from './useSectionShortcuts'

/**
 * Master app shell. Sync with the player screen and the global shortcuts live here, so they
 * keep running whichever section is open.
 */
export function MasterLayout() {
  const displays = useMasterSync()
  useSectionShortcuts()
  usePartyWriteBack()
  useLiveSceneRefresh()
  useBattleShowLink()
  // After the link: it reads the intro that the link has just put on air.
  useIntroTimer()
  useTextAutoHide()
  // The Regia has its own on-air monitor; the floating one would cover it.
  const onStage = useMatch('/master/stage') !== null

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <MasterSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <CommandStrip displays={displays} />
        <main className="@container flex-1 p-6">
          <Outlet />
        </main>
      </div>
      {/* Above every section: the GM can keep an eye on the player screen while editing sheets. */}
      {!onStage && <FloatingPreview />}
    </div>
  )
}
