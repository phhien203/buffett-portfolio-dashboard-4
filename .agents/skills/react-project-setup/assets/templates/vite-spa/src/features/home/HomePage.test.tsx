import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vite-plus/test'

import { server } from '@/mocks/server'
import { renderWithProviders, screen } from '@/test/render'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('shows the API status once it has loaded', async () => {
    renderWithProviders(<HomePage />)

    expect(await screen.findByText(/api status: ok/i)).toBeInTheDocument()
  })

  it('shows a degraded status reported by the API', async () => {
    server.use(
      http.get('*/health', () =>
        HttpResponse.json({ status: 'degraded', version: '1.0.0' }),
      ),
    )

    renderWithProviders(<HomePage />)

    expect(await screen.findByText(/api status: degraded/i)).toBeInTheDocument()
  })

  it('shows the error fallback when the API fails', async () => {
    server.use(
      http.get('*/health', () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
    )

    renderWithProviders(<HomePage />)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/something went wrong/i)).toBeInTheDocument()
  })
})
