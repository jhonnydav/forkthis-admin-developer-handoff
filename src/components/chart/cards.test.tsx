import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ChartFrame } from '@/components/chart/primitives'
import { DeltaChip, StatTile } from '@/components/chart/StatTile'

describe('ChartFrame', () => {
  const table = { headers: ['A', 'B'], rows: [['x', 1]] }

  it('leads with the takeaway, and the title steps back to a label', () => {
    render(
      <ChartFrame title="Visits each day" takeaway="Visits are up 12%." table={table}>
        <p>the chart</p>
      </ChartFrame>,
    )
    expect(screen.getByText('Visits are up 12%.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Visits each day' }).className).toContain('text-text-secondary')
  })

  it('lets the title carry the panel when there is no takeaway', () => {
    render(
      <ChartFrame title="Plain panel">
        <p>x</p>
      </ChartFrame>,
    )
    expect(screen.getByRole('heading', { name: 'Plain panel' }).className).toContain('text-text-primary')
  })

  it('keeps the chart visible and exact data semantically accessible without view toggles', () => {
    render(<ChartFrame title="T" table={table}><p>the chart</p></ChartFrame>)
    expect(screen.getByText('the chart')).toBeInTheDocument()
    expect(screen.getByRole('table',{name:'T exact values'})).toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Chart'})).toBeNull()
    expect(screen.queryByRole('button',{name:'Table'})).toBeNull()
  })

  it('has no toggle when there is no table to show', () => {
    render(
      <ChartFrame title="T">
        <p>x</p>
      </ChartFrame>,
    )
    expect(screen.queryByRole('group', { name: 'T: view' })).toBeNull()
  })
})

describe('DeltaChip', () => {
  it('writes the change out with what it is a change from, and says up or down in words', () => {
    render(<DeltaChip delta={26.94} label="vs previous 7 days" />)
    expect(screen.getByText(/Up/)).toBeInTheDocument()
    expect(screen.getByText(/26\.9%/)).toBeInTheDocument()
    expect(screen.getByText('vs previous 7 days')).toBeInTheDocument()
  })

  it('says down for a fall', () => {
    render(<DeltaChip delta={-5} />)
    expect(screen.getByText(/Down/)).toBeInTheDocument()
    expect(screen.getByText('vs previous period')).toBeInTheDocument()
  })
})

describe('StatTile', () => {
  it('puts the number first, then the change, then the context', () => {
    render(
      <MemoryRouter>
        <StatTile label="Active this week" value="165" delta={12} deltaLabel="vs previous 7 days" sub="People who used the app" />
      </MemoryRouter>,
    )
    expect(screen.getByText('Active this week')).toBeInTheDocument()
    expect(screen.getByText('165')).toBeInTheDocument()
    expect(screen.getByText('vs previous 7 days')).toBeInTheDocument()
    expect(screen.getByText('People who used the app')).toBeInTheDocument()
  })

  it('says plainly when there is nothing to compare with — which is not "no change"', () => {
    render(
      <MemoryRouter>
        <StatTile label="L" value="1" delta={null} />
      </MemoryRouter>,
    )
    expect(screen.getByText('No earlier period to compare')).toBeInTheDocument()
  })

  it('is a link only when it has somewhere to go', () => {
    const { rerender } = render(
      <MemoryRouter>
        <StatTile label="L" value="1" />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('link')).toBeNull()
    rerender(
      <MemoryRouter>
        <StatTile label="L" value="1" href="/users" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', '/users')
  })
})
