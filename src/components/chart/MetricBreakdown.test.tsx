import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MetricBreakdown } from '@/components/chart/MetricBreakdown'
import { PerformanceTable } from '@/screens/ContentPerformance'

describe('analytics representations', () => {
  it('shows each breakdown value and share, including small categories', () => {
    render(<MetricBreakdown unit="entries" rows={[{ label: 'Meals', value: 9 }, { label: 'Water', value: 1 }]} />)
    expect(screen.getByText(/9 \/ 10 · 90%/)).toBeInTheDocument()
    expect(screen.getByText(/1 \/ 10 · 10%/)).toBeInTheDocument()
  })

  it('opens the correct item when two content titles are the same', () => {
    const common = { title: 'Bowl', kind: 'recipe' as const, views: 2, saves: 1, prevViews: 1, prevSaves: 1 }
    render(<MemoryRouter><PerformanceTable stats={[{ ...common, id: 'first' }, { ...common, id: 'second' }]} /></MemoryRouter>)
    const links = screen.getAllByRole('link', { name: 'Bowl' })
    expect(links[0]).toHaveAttribute('href', '/content/recipes/first')
    expect(links[1]).toHaveAttribute('href', '/content/recipes/second')
  })
})
