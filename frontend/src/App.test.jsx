import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import App from './App'

vi.mock('./components/Sidebar', () => ({
  default: () => <aside data-testid="sidebar" />,
}))

vi.mock('./components/TopBar', () => ({
  default: () => <header data-testid="topbar" />,
}))

vi.mock('./pages/Overview', () => ({
  default: () => <main>Overview Page</main>,
}))

vi.mock('./pages/Classification', () => ({
  default: () => <main>Classification Page</main>,
}))

vi.mock('./pages/Forecasting', () => ({
  default: () => <main>Forecasting Page</main>,
}))

vi.mock('./pages/AgenticMonitor', () => ({
  default: () => <main>Agent Monitor Page</main>,
}))

vi.mock('./pages/Clustering', () => ({
  default: () => <main>Clustering Page</main>,
}))

vi.mock('./pages/ImageDetection', () => ({
  default: () => <main>Image Detection Page</main>,
}))

vi.mock('./pages/GAN', () => ({
  default: () => <main>GAN Page</main>,
}))

vi.mock('./pages/PolicyAI', () => ({
  default: () => <main>Policy AI Page</main>,
}))

const renderAppAt = (path) => render(
  <MemoryRouter
    initialEntries={[path]}
    future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
  >
    <App />
  </MemoryRouter>,
)

describe('App routing', () => {
  it('redirects the root path to overview', async () => {
    renderAppAt('/')

    expect(await screen.findByText('Overview Page')).toBeInTheDocument()
    expect(screen.getByTestId('sidebar')).toBeInTheDocument()
    expect(screen.getByTestId('topbar')).toBeInTheDocument()
  })

  it('renders the classification route', async () => {
    renderAppAt('/classification')

    expect(await screen.findByText('Classification Page')).toBeInTheDocument()
  })

  it('renders the agent monitor route', async () => {
    renderAppAt('/agentic-monitor')

    expect(await screen.findByText('Agent Monitor Page')).toBeInTheDocument()
  })
})
