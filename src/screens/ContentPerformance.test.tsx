import { beforeEach, describe, expect, it } from 'vitest'
import { act,render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { ContentPerformance, contentActivitySeries } from './ContentPerformance'
import { resetFiltersForTests,setFilter } from '@/state/filtersStore'
import { population } from '@/data/population'
import { contentReach } from '@/lib/metrics/acquisition'
import { zeroResultSearches } from '@/lib/metrics/ai'
import { dayRange, preset } from '@/lib/metrics/window'

beforeEach(() => resetFiltersForTests())

describe('content insights', () => {
  it('shows labeled demo leaders, strongest conversion evidence and weaker content evidence', () => {
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    expect(screen.getByText('Analytics use demonstration records, not live activity.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Most opened recipe' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Most opened fast hack' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Top restaurant by hack opens' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Strongest save rate' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Needs a look' })).toBeInTheDocument()
    expect(within(screen.getByRole('region',{name:'Content leaders'})).getByText(/viewers saved/)).toBeInTheDocument()
  })
  it('switches the content charts between views and saves while keeping item links', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Recipes people open most' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Most saved/ }))
    const panel = screen.getByRole('heading', { name: 'Recipes people save most' }).closest('section')!
    expect(panel.querySelector('[data-ranking-column]')).not.toBeInTheDocument()
    expect(within(within(panel).getByRole('list',{name:'Saves by content'})).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(within(panel).getByRole('list', { name: 'Saves by content' })).toHaveTextContent('Grilled Chicken Grain Bowl')
    expect(within(panel).getByRole('link', { name: 'Grilled Chicken Grain Bowl' })).toHaveAttribute('href', '/content/recipes/content_recipe_grilled-chicken-grain-bowl')
  })

  it('shows every matching missing-search row with direct selection and creation', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
    const list=screen.getByRole('list',{name:'Missing searches ranked by frequency'})
    expect(within(list).getAllByRole('listitem')).toHaveLength(zeroResultSearches(population,preset(30)).length)
    await user.click(within(list).getByRole('button',{name:/low carb taco bell/}))
    expect(screen.getByRole('button',{name:'Create a fast hack for low carb taco bell'})).toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Explore missing searches'})).not.toBeInTheDocument()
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
    const coverage=screen.getByRole('list',{name:'Fast hacks per restaurant'})
    expect(screen.queryByRole('button',{name:'View all restaurants'})).not.toBeInTheDocument()
    await user.click(within(coverage).getByRole('button', { name: /Chipotle/ }))
    expect(within(screen.getByRole('dialog', { name: 'Chipotle' })).getByRole('link', { name: 'Chicken Bowl' })).toHaveAttribute('href', '/content/hacks/content_hack_chipotle-chicken-bowl')
  })
})

it('daily opens and saves exactly reconcile to content reach, preserving the selected catalogue cut', () => {
  const range = preset(30)
  const ids = new Set(population.events.flatMap(event => event.contentId?.startsWith('content_recipe_') ? [event.contentId] : []))
  const activity = contentActivitySeries(population, range, ids)
  const reach = contentReach(population, range, ids)
  expect(activity.opens.map(point => point.date)).toEqual(dayRange(range))
  expect(activity.opens.reduce((sum,point)=>sum+point.value,0)).toBe(reach[0].views)
  expect(activity.saves.reduce((sum,point)=>sum+point.value,0)).toBe(reach[0].saves)
  const empty = contentActivitySeries(population, range, new Set())
  expect(empty.opens.every(point=>point.value===0)).toBe(true)
  expect(empty.saves.every(point=>point.value===0)).toBe(true)
})

it('keeps exact accessible data alongside default charts, without mode switches', () => {
  render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
  const chart = screen.getByRole('heading', { name:'Content activity over time' }).closest('section')!
  expect(within(chart).getByRole('table',{name:'Content activity over time exact values'})).toHaveTextContent('Opens')
  expect(within(chart).getByRole('table',{name:'Content activity over time exact values'})).toHaveTextContent('Saves')
  expect(within(chart).queryByRole('button',{name:'Table'})).not.toBeInTheDocument()
  const conversion = screen.getByRole('heading',{name:'From opening to saving'}).closest('section')!
  expect(within(conversion).getByRole('table',{name:'From opening to saving exact values'})).toHaveTextContent('Viewers who saved')
  expect(within(conversion).getByLabelText('Viewers and viewers who saved by content type')).toBeInTheDocument()
  expect(within(conversion).getAllByText('viewers saved',{exact:true})).toHaveLength(2)
  expect(conversion.querySelector('[data-ranking-column]')).not.toBeInTheDocument()
  const sources=screen.getByRole('table',{name:'Opening and saving rates by traffic source'})
  expect(within(sources).getByRole('columnheader',{name:'Opened / visits'})).toBeInTheDocument()
  expect(within(sources).getByRole('columnheader',{name:'Saved / openers'})).toBeInTheDocument()
  expect(sources).toHaveTextContent(/\d+ of \d+/)
  expect(sources.querySelector('[data-ranking-column]')).not.toBeInTheDocument()
})

it('does not imply a save or no-result rate when the selected audience recorded no data', () => {
  render(<MemoryRouter><ContentPerformance /></MemoryRouter>)
  act(()=>setFilter('country','No matching fixture country'))
  expect(screen.getByText('No search activity in this range')).toBeInTheDocument()
  const conversion = screen.getByRole('heading',{name:'From opening to saving'}).closest('section')!
  expect(within(conversion).getAllByText('Not enough viewers to compare.')).toHaveLength(2)
  expect(within(conversion).getByRole('table',{name:'From opening to saving exact values'})).toHaveTextContent('—')
})
