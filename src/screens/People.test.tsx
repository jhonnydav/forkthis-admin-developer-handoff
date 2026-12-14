import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { People } from '@/screens/People'
import { resetFiltersForTests } from '@/state/filtersStore'

vi.mock('@/components/chart/GeoMap', () => ({
  GeoMap: () => <div aria-label="Interactive audience map" />,
}))

beforeEach(() => resetFiltersForTests())

describe('People (consolidated analytics)', () => {
  it('opens on one scorecard view with the sections the page keeps', () => {
    render(
      <MemoryRouter>
        <People />
      </MemoryRouter>,
    )
    expect(screen.getByRole('tab', { name: /Active people/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('heading', { name: 'Where people come from' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Visits and drop-off' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Who they are' })).toBeInTheDocument()
  })

  it('keeps the four headline decisions visible', () => {
    render(
      <MemoryRouter>
        <People />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'People' })).toBeInTheDocument()
    for (const label of ['Active people', 'New people', 'Visits']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('combines activation, app usage and tracking in one page', () => {
    render(
      <MemoryRouter>
        <People />
      </MemoryRouter>,
    )

    for (const heading of [
      'People using the app each day',
      'From signing up to saving something',
      'What people log',
      'Where logged meals come from',
    ]) {
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    }
  })
})
