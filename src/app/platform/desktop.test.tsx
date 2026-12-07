import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DesktopControls, MonitorPicker } from '@/features/master/shell/DesktopControls'

import { routes } from '../router/routes'
import type { DisplayInfo, FableScreenBridge, UpdateStatus } from './desktop'
import { openPlayerScreen } from './displayWindow'

const laptop: DisplayInfo = { id: 1, label: 'Laptop', width: 1920, height: 1080, primary: true }
const tv: DisplayInfo = { id: 2, label: 'TV', width: 3840, height: 2160, primary: false }

/** A desktop bridge with spies, installed as window.fableScreen. */
function installBridge(
  displays: DisplayInfo[] = [laptop, tv],
  update: UpdateStatus = { state: 'idle' },
) {
  let listener: ((status: UpdateStatus) => void) | null = null
  const bridge = {
    isDesktop: true,
    getVersion: vi.fn<FableScreenBridge['getVersion']>(async () => '1.0.0'),
    listDisplays: vi.fn<FableScreenBridge['listDisplays']>(async () => displays),
    getDisplayPreference: vi.fn<FableScreenBridge['getDisplayPreference']>(async () => null),
    setDisplayPreference: vi.fn<FableScreenBridge['setDisplayPreference']>(async () => {}),
    openDisplay: vi.fn<FableScreenBridge['openDisplay']>(async () => {}),
    closeDisplay: vi.fn<FableScreenBridge['closeDisplay']>(async () => {}),
    getUpdateStatus: vi.fn<FableScreenBridge['getUpdateStatus']>(async () => update),
    installUpdate: vi.fn<FableScreenBridge['installUpdate']>(async () => {}),
    saveFableFile: vi.fn<FableScreenBridge['saveFableFile']>(async () => true),
    onUpdateStatus: vi.fn<FableScreenBridge['onUpdateStatus']>((cb) => {
      listener = cb
      return () => {
        listener = null
      }
    }),
  } satisfies FableScreenBridge
  window.fableScreen = bridge
  return { bridge, emit: (status: UpdateStatus) => listener?.(status) }
}

afterEach(() => {
  delete window.fableScreen
  vi.restoreAllMocks()
})

describe('opening the player screen', () => {
  it('opens a pop-up in the browser, and says when it was blocked', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    expect(await openPlayerScreen()).toBe(false)
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining('#/display'),
      'fable-screen-display',
      expect.any(String),
    )
  })

  it('asks the desktop app instead, which places it on its monitor', async () => {
    const { bridge } = installBridge()
    const open = vi.spyOn(window, 'open')
    expect(await openPlayerScreen()).toBe(true)
    expect(bridge.openDisplay).toHaveBeenCalledOnce()
    expect(open).not.toHaveBeenCalled()
  })
})

describe('desktop controls', () => {
  it('show nothing in the browser', () => {
    const { container } = render(<DesktopControls />)
    expect(container).toBeEmptyDOMElement()
  })

  it('let the GM pick the monitor of the player screen', async () => {
    const { bridge } = installBridge()
    render(<MonitorPicker desktop={bridge} />)
    const picker = await screen.findByRole('combobox', { name: 'Monitor dello schermo giocatori' })
    expect(picker).toHaveValue('')
    expect(screen.getByRole('option', { name: /Laptop · 1920×1080 \(principale\)/ })).toBeVisible()

    await userEvent.selectOptions(picker, 'TV · 3840×2160')
    expect(bridge.setDisplayPreference).toHaveBeenCalledWith(2)
    await userEvent.selectOptions(picker, 'Automatico (secondo monitor)')
    expect(bridge.setDisplayPreference).toHaveBeenLastCalledWith(null)
  })

  it('offer no monitor choice with a single monitor', async () => {
    const { bridge } = installBridge([laptop])
    render(<MonitorPicker desktop={bridge} />)
    expect(await screen.findByText(/C'è un solo monitor/)).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('offer to restart once an update is downloaded, never before', async () => {
    const { bridge, emit } = installBridge([laptop])
    render(<DesktopControls />)
    await waitFor(() => expect(bridge.onUpdateStatus).toHaveBeenCalled())
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    act(() => emit({ state: 'downloading', version: '1.1.0', percent: 40 }))
    expect(screen.getByRole('status')).toHaveTextContent('Download aggiornamento… 40%')

    act(() => emit({ state: 'ready', version: '1.1.0' }))
    expect(screen.getByRole('status')).toHaveTextContent('Versione 1.1.0 pronta')
    await userEvent.click(screen.getByRole('button', { name: 'Riavvia e aggiorna' }))
    expect(bridge.installUpdate).toHaveBeenCalledOnce()
  })

  it('show an update that was ready before the page loaded', async () => {
    installBridge([laptop], { state: 'ready', version: '2.0.0' })
    render(<DesktopControls />)
    expect(await screen.findByText('Versione 2.0.0 pronta')).toBeInTheDocument()
  })
})

describe('player screen in the desktop app', () => {
  it('needs no click to start the sound', async () => {
    installBridge()
    const router = createMemoryRouter(routes, { initialEntries: ['/display'] })
    render(<RouterProvider router={router} />)
    expect(await screen.findByTestId('battle-stage')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Premi per iniziare/ })).not.toBeInTheDocument()
  })
})
