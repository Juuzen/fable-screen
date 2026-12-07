import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { useDisplayStore } from '@/features/display/state/displayStore'

import { routes } from './routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('routes', () => {
  it('redirects / to the Regia', async () => {
    const router = renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Plancia del Master' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Regia', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/master/stage')
  })

  it('sends the old paths to their new places', async () => {
    const router = renderAt('/master/screen')
    expect(await screen.findByRole('region', { name: 'Campo' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/master/battle')

    await router.navigate('/master/scenes')
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/stage'))
  })

  it('navigates between sections from the sidebar, keeping the command strip', async () => {
    const router = renderAt('/master/battle')
    const nav = await screen.findByRole('navigation', { name: 'Sezioni della plancia' })
    await screen.findByRole('region', { name: 'Campo' })
    const current = within(nav).getByRole('link', { name: 'Battaglia' })
    expect(current).toHaveAttribute('aria-current', 'page')

    await userEvent.click(within(nav).getByRole('link', { name: 'Immagini e video' }))
    expect(
      await screen.findByRole('heading', { name: 'Immagini e video', level: 2 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sfondi', level: 3 })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/master/video')
    expect(screen.getByTestId('battle-phase')).toBeInTheDocument()

    await userEvent.keyboard('{Alt>}1{/Alt}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/master/stage'))
  })

  it('shows a pop-up warning when the Display window is blocked', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    renderAt('/master')
    await userEvent.click(await screen.findByRole('button', { name: 'Apri schermo giocatori' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/popup/i)
  })

  it('renders the Display behind an audio-unlock gate', async () => {
    renderAt('/display')
    expect(await screen.findByTestId('battle-stage')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Premi per iniziare/ }))
    expect(screen.getByTestId('waiting-screen')).toHaveTextContent('In attesa della battaglia…')
    expect(screen.getByText('Plancia del Master non collegata')).toBeInTheDocument()
  })

  it('renders the sample encounter with ?demo=1', async () => {
    renderAt('/display?demo=1')
    expect(await screen.findByTestId('party-slot-a1')).toHaveTextContent('Lyra')
    useDisplayStore.getState().showBattle(null)
  })
})
