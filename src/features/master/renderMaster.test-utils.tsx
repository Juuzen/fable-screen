import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { AudioLibraryPage } from './assets/AudioLibraryPage'
import { VideoLibraryPage } from './assets/VideoLibraryPage'
import { EncountersPage } from './encounters/EncountersPage'
import { FontLibraryPage } from './fonts/FontLibraryPage'
import { UnitLibraryPage } from './library/UnitLibraryPage'
import { SceneEditorPage } from './scenes/SceneEditorPage'
import { ScreenControlPage } from './screen/ScreenControlPage'
import { SettingsPage } from './settings/SettingsPage'
import { MasterLayout } from './shell/MasterLayout'
import { RegiaPage } from './stage/RegiaPage'
import { EffectEditorPage } from './studio/EffectEditorPage'
import { EffectsPage } from './studio/EffectsPage'

/** Renders the Master shell eagerly (no lazy routes), at the battle page by default. */
export function renderMaster(path = '/master/battle') {
  const router = createMemoryRouter(
    [
      {
        path: '/master',
        element: <MasterLayout />,
        children: [
          { path: 'stage', element: <RegiaPage /> },
          { path: 'battle', element: <ScreenControlPage /> },
          { path: 'encounters', element: <EncountersPage /> },
          { path: 'party', element: <UnitLibraryPage kind="party" /> },
          { path: 'enemies', element: <UnitLibraryPage kind="enemy" /> },
          { path: 'scenes/:sceneId', element: <SceneEditorPage /> },
          { path: 'effects', element: <EffectsPage /> },
          { path: 'effects/:effectId', element: <EffectEditorPage /> },
          { path: 'audio', element: <AudioLibraryPage /> },
          { path: 'video', element: <VideoLibraryPage /> },
          { path: 'fonts', element: <FontLibraryPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}
