import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { library } from '@/app/library/library'
import { exportLibrary } from '@/app/library/transfer/exportLibrary'
import { unpackFable } from '@/app/library/transfer/fableFile'
import type { FableScreenBridge } from '@/app/platform/desktop'
import { createNarrativeScene } from '@/domain'

import { renderMaster } from '../renderMaster.test-utils'
import { useRegia } from '../stage/regiaStore'

async function reset() {
  await Promise.all([
    library.db.areas.clear(),
    library.db.scenes.clear(),
    library.db.assets.clear(),
    library.db.assetBlobs.clear(),
  ])
  useRegia.setState({ areaId: null, sceneId: null })
}

/** A .fable file holding the area "Porto" with one scene and its picture. */
async function portoFile(): Promise<File> {
  const picture = await library.addAsset({
    name: 'Alba',
    blob: new Blob(['dawn'], { type: 'image/png' }),
    role: 'background',
  })
  const porto = await library.createArea('Porto', picture.id)
  await library.addScene(createNarrativeScene('molo', 'Molo'), porto.id)
  const { bytes } = await exportLibrary({ kind: 'areas', areaIds: [porto.id] })
  await reset()
  return new File([bytes as BlobPart], 'porto.fable', { type: 'application/zip' })
}

describe('backup and transfer', () => {
  beforeEach(reset)
  afterEach(() => {
    delete window.fableScreen
  })

  it('shows what a file holds, imports it and opens it in the Regia', async () => {
    const file = await portoFile()
    const user = userEvent.setup()
    const router = renderMaster('/master/settings')
    const block = await screen.findByRole('region', { name: 'Backup e trasferimento' })

    await user.upload(within(block).getByLabelText('Importa un file .fable'), file)
    const review = await within(block).findByRole('region', { name: 'Contenuto di porto.fable' })
    expect(within(review).getByText('Porto')).toBeInTheDocument()
    expect(within(review).getByText('1 file, 4 B')).toBeInTheDocument()
    // An area export has no settings to replace.
    expect(within(review).queryByRole('switch')).toBeNull()

    await user.click(within(review).getByRole('button', { name: 'Importa' }))
    expect(
      await within(block).findByText('Importato: 1 area, 1 scena, 0 schede, 1 file.'),
    ).toBeInTheDocument()
    const [area] = await library.listAreas()
    expect(area?.name).toBe('Porto')
    expect(await library.listScenes(area!.id)).toHaveLength(1)

    await user.click(within(block).getByRole('button', { name: 'Apri nella Regia' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/stage'))
    expect(useRegia.getState().areaId).toBe(area!.id)
  })

  it('refuses a file that is not a .fable, changing nothing', async () => {
    const user = userEvent.setup()
    renderMaster('/master/settings')
    const block = await screen.findByRole('region', { name: 'Backup e trasferimento' })
    await user.upload(
      within(block).getByLabelText('Importa un file .fable'),
      new File(['hello'], 'notes.fable'),
    )
    expect(await within(block).findByRole('alert')).toHaveTextContent(
      'Questo non è un file .fable di Fable Screen.',
    )
    expect(await library.listAreas()).toEqual([])
  })

  it('the desktop app saves an area where the GM chooses', async () => {
    const saveFableFile = vi.fn<FableScreenBridge['saveFableFile']>(async () => true)
    window.fableScreen = {
      isDesktop: true,
      getVersion: async () => '1.0.0',
      listDisplays: async () => [],
      getDisplayPreference: async () => null,
      setDisplayPreference: async () => {},
      openDisplay: async () => {},
      closeDisplay: async () => {},
      onUpdateStatus: () => () => {},
      getUpdateStatus: async () => ({ state: 'idle' }),
      installUpdate: async () => {},
      saveFableFile,
    }
    const porto = await library.createArea('Porto di Nerea')
    await library.addScene(createNarrativeScene('molo', 'Molo'), porto.id)
    const user = userEvent.setup()
    renderMaster('/master/stage')

    const areas = await screen.findByRole('navigation', { name: 'Aree' })
    await user.click(await within(areas).findByRole('button', { name: 'Modifica Porto di Nerea' }))
    await user.click(within(areas).getByRole('button', { name: 'Esporta area' }))

    expect(await within(areas).findByRole('status')).toHaveTextContent(
      /Salvato porto-di-nerea\.fable/,
    )
    const [name, bytes] = saveFableFile.mock.calls[0]!
    expect(name).toBe('porto-di-nerea.fable')
    expect(unpackFable(bytes).manifest.scenes.map((s) => s.name)).toEqual(['Molo'])
  })
})
