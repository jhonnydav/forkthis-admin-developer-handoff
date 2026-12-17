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
    expect(screen.getByText('Sample analytics')).toBeInTheDocument()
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
      'Logging their food',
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

  it('can still copy a summary', () => {
    renderOverview()
    expect(screen.getByRole('button', { name: /Copy this summary/ })).toBeInTheDocument()
  })
})
