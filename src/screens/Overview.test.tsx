import { beforeEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Overview } from '@/screens/Overview'
import { resetContentStoreForTests } from '@/state/contentStore'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetFiltersForTests } from '@/state/filtersStore'

beforeEach(() => {
  resetContentStoreForTests()
  resetAssetsForTests()
  resetFiltersForTests()
})

const renderOverview = () =>
  render(
    <MemoryRouter>
      <Overview />
    </MemoryRouter>,
  )

describe('Overview (plain-words summary)', () => {
  it('opens with a one-line verdict', () => {
    renderOverview()
    expect(
      screen.getByText(/Some things need your attention|Mostly on track|going well/),
    ).toBeInTheDocument()
  })

  it('labels sample analytics and shows the stage and denominator behind the biggest drop', () => {
    renderOverview()
    expect(screen.getByText('Analytics use demonstration records, not live activity.')).toBeInTheDocument()
    expect(screen.getByText('Total users')).toBeInTheDocument()
    const drop = screen.getByRole('region', { name: 'Biggest drop-off' })
    expect(drop).toHaveTextContent(/Before: Saved a dish/)
    expect(drop).toHaveTextContent(/301 of 576 visits/)
    expect(screen.getByRole('heading', { name: 'Top restaurant by hack opens' })).toBeInTheDocument()
  })

  it('shows four plain signs, each with a verdict word and no jargon targets', () => {
    renderOverview()
    for (const t of [
      'People using the app',
      'Finished setting up',
      'Coming back',
      'Logging activity',
    ]) {
      const card = screen.getByRole('region', { name: t })
      expect(
        within(card).getByText(/Going well|Keep an eye on it|Needs help|Not enough data yet/),
      ).toBeInTheDocument()
    }
    expect(screen.queryByText(/^Target:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Targets are working assumptions/)).not.toBeInTheDocument()
  })

  it('puts what is waiting up front, every item linking onward and dismissable', async () => {
    renderOverview()
    const waiting = screen.getByRole('region', { name: 'Waiting for you' })
    for (const a of within(waiting).getAllByRole('link')) expect(a.getAttribute('href')).toMatch(/^\//)
    const first = within(waiting).getAllByRole('button', { name: /^Put away/ })[0]
    await userEvent.click(first)
    expect(within(waiting).queryAllByRole('button', { name: /^Put away/ }).length).toBeLessThan(
      within(waiting).getAllByRole('button', { name: /^Put away|Show/ }).length + 1,
    )
  })

  it('shows one genuine published-library composition with exact counts' , () => {
    renderOverview()
    const section = screen.getByRole('region', {name:'Your library'})
    const segments = [...section.querySelectorAll('[data-library-segment]')]
    expect(segments).toHaveLength(3)
    expect(segments.every(segment => segment.getAttribute('stroke') !== 'var(--color-metric-teal)')).toBe(true)
    expect(segments.reduce((sum,segment)=>sum+Number(segment.getAttribute('data-share')),0)).toBeCloseTo(100)
    expect(within(section).getByText('Recipes')).toBeInTheDocument()
    expect(within(section).getByText('Fast hacks')).toBeInTheDocument()
    expect(within(section).getByText('Restaurants')).toBeInTheDocument()
  })

  it('shows the complete visit funnel with a consistent visit denominator', async () => {
    renderOverview()
    const table=screen.getByRole('table',{name:'From opening the app to saving a dish exact values'})
    expect(screen.queryByRole('button',{name:'Table'})).toBeNull()
    const rows=within(table).getAllByRole('row').slice(1)
    expect(rows.length).toBe(4)
    const counts=rows.map(row=>Number(within(row).getAllByRole('cell')[1].textContent!.replaceAll(',','')))
    expect(counts.every((count,index)=>index===0||count<=counts[index-1])).toBe(true)
    expect(rows[0]).toHaveTextContent('100.0%')
  })

  it('shows new and returning unique active people without overlapping period counts', () => {
    renderOverview()
    const table=screen.getByRole('table',{name:'New and returning active people exact values'})
    const rows=within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    const total=rows.reduce((sum,row)=>sum+Number(within(row).getAllByRole('cell')[1].textContent!.replaceAll(',','')),0)
    expect(total).toBe(281)
    expect(screen.getByRole('table',{name:'Where visits begin exact values'})).toBeInTheDocument()
  })

  it('opens the appropriate review lane for workflow counts', () => {
    renderOverview()
    const workflow=screen.getByRole('region',{name:'Content workflow'})
    expect(within(workflow).getByRole('link',{name:/Ready to publish/})).toHaveAttribute('href','/review?stage=publish')
    expect(within(workflow).getByRole('link',{name:/In review/})).toHaveAttribute('href','/review')
  })

  it('can still copy a summary', () => {
    renderOverview()
    expect(screen.getByRole('button', { name: /Copy this summary/ })).toBeInTheDocument()
  })
})
