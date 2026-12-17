import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { People } from '@/screens/People'
import { resetFiltersForTests, setFilter, setRange } from '@/state/filtersStore'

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
  it('shows one reach bar per distinct page, an active-person denominator, and collapsed details', () => {
    render(<MemoryRouter><People /></MemoryRouter>)
    const section = screen.getByRole('region', { name: 'Page usage' })
    const chart = within(section).getByRole('list', { name: 'Unique people by page' })
    const rows = within(chart).getAllByRole('listitem')
    expect(rows).toHaveLength(7)
    const columns = chart.querySelectorAll<HTMLElement>('[data-chart-column]')
    expect(columns).toHaveLength(7)
    expect(Number.parseFloat(columns[0].style.height)).toBeGreaterThan(Number.parseFloat(columns[6].style.height))
    expect(Number.parseFloat(columns[0].style.height)).toBeLessThanOrEqual(100)
    expect(within(section).getByText('100%', { exact: true })).toBeInTheDocument()
    expect(within(section).getByText('0%', { exact: true })).toBeInTheDocument()
    expect(within(chart).getAllByText('LogThis!')).toHaveLength(1)
    expect(within(section).getByText(/active people/)).toBeInTheDocument()
    expect(within(section).getByText(/each person counts once per page/i)).toBeInTheDocument()
    expect(within(section).queryByRole('heading', { name: 'Who uses which' })).not.toBeInTheDocument()
    const detail = within(section).getByText('Visits, time and meal logging')
    expect(detail.parentElement).not.toHaveAttribute('open')
    fireEvent.click(detail)
    expect(detail.parentElement).toHaveAttribute('open')
  })

  it('updates unique reach with audience filters and handles a date range without visits', () => {
    render(<MemoryRouter><People /></MemoryRouter>)
    const chart = () => screen.getByRole('list', { name: 'Unique people by page' })
    const initial = chart().textContent
    act(() => setFilter('platform', 'ios'))
    expect(chart().textContent).not.toEqual(initial)
    act(() => setRange({ kind: 'custom', from: '2000-01-01', to: '2000-01-05' }))
    expect(screen.queryByRole('list', { name: 'Unique people by page' })).not.toBeInTheDocument()
    expect(screen.getByText('No page visits for this audience in the selected date range.')).toBeInTheDocument()
  })

})
