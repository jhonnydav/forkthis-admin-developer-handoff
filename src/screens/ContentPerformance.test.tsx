import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { ContentPerformance } from './ContentPerformance'
import { resetFiltersForTests } from '@/state/filtersStore'
import { population } from '@/data/population'
import { zeroResultSearches } from '@/lib/metrics/ai'
import { preset } from '@/lib/metrics/window'

beforeEach(() => resetFiltersForTests())

describe('content insights', () => {
  it('shows labeled demo leaders, strongest conversion evidence and weaker content evidence', () => {
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    expect(screen.getByText('Sample analytics')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Most opened recipe' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Most opened fast hack' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Top restaurant by hack opens' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Strongest save rate' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Needs a look' })).toBeInTheDocument()
    expect(screen.getByText(/viewers saved/)).toBeInTheDocument()
  })
  it('switches the content charts between views and saves while keeping item links', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Recipes people open most' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Most saved/ }))
    const panel = screen.getByRole('heading', { name: 'Recipes people save most' }).closest('section')!
    expect(within(panel).getByRole('list', { name: 'Saves by content' })).toHaveTextContent('Grilled Chicken Grain Bowl')
    expect(within(panel).getByRole('link', { name: 'Grilled Chicken Grain Bowl' })).toHaveAttribute('href', '/content/recipes/content_recipe_grilled-chicken-grain-bowl')
  })

  it('opens missing searches and shows a selected search detail', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    await user.click(screen.getByRole('button', { name: 'Explore missing searches' }))
    const list = screen.getByRole('dialog', { name: 'Searches that found nothing' })
    await user.click(within(list).getByRole('button', { name: /low carb taco bell/ }))
    expect(screen.getByRole('dialog', { name: 'low carb taco bell' })).toHaveTextContent('11 times')
    expect(screen.getByRole('button', { name: 'Create a fast hack' })).toBeInTheDocument()
  })

  it('maps an inline missing-search selection into a prefilled fast-hack draft', async () => {
    const user = userEvent.setup()
    const router = createMemoryRouter(
      [
        { path: '/content', element: <ContentPerformance /> },
        { path: '/content/hacks/new', element: <p>New fast hack</p> },
      ],
      { initialEntries: ['/content'] },
    )
    render(<RouterProvider router={router} />)
    const second = zeroResultSearches(population, preset(30))[1]
    const list = screen.getByRole('list', { name: 'Missing searches ranked by frequency' })

    await user.click(within(list).getByText(second.label).closest('button')!)
    await user.click(screen.getByRole('button', { name: `Create a fast hack for ${second.label}` }))

    expect(router.state.location.pathname).toBe('/content/hacks/new')
    expect(router.state.location.search).toBe(`?title=${encodeURIComponent(second.label)}`)
  })

  it('opens restaurant coverage and lists the selected restaurant’s hacks', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    await user.click(screen.getByRole('button', { name: 'View all restaurants' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Chipotle/ }))
    expect(within(screen.getByRole('dialog', { name: 'Chipotle' })).getByRole('link', { name: 'Chicken Bowl' })).toHaveAttribute('href', '/content/hacks/content_hack_chipotle-chicken-bowl')
  })
})
