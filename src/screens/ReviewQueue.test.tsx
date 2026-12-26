import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ReviewQueue } from '@/screens/ReviewQueue'
import { resetAssetsForTests } from '@/state/assetStore'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetSettingsForTests } from '@/state/settingsStore'
import { resetFiltersForTests, setFilters } from '@/state/filtersStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { setRole } from '@/state/session'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem & { kind: 'recipe' }
const DAY = 86_400_000

/** An in-review recipe `days` old: complete, macros agreeing (170 kcal), a
 * photograph — so it carries no flags unless `payload` adds one. */
const item = (
  id: string,
  title: string,
  days: number,
  over: { payload?: Partial<typeof recipe.payload>; base?: Partial<ContentItem> } = {},
): ContentItem =>
  ({
    ...recipe,
    id,
    status: 'in_review',
    rejectionReason: undefined,
    sourceJobId: undefined,
    createdAt: new Date(Date.now() - days * DAY - 60_000).toISOString(),
    ...over.base,
    payload: {
      ...recipe.payload,
      title,
      description: 'Good',
      image: '/img/food-cards-v2/01-chicken-bowl',
      calories: 170,
      protein: 10,
      carbs: 10,
      fat: 10,
      ...over.payload,
    },
  }) as ContentItem

/** Waiting 4: overdue 1 (Old), aging 2 (Mid, Needs), fresh 1 (New); only
 * Needs is missing a field. Mid and New came from an import. */
const seed = () =>
  resetContentStoreForTests([
    item('r3', 'Needs soup', 5, { payload: { description: '' } }),
    item('r1', 'Old soup', 20),
    item('r4', 'New soup', 1, { base: { sourceJobId: 'job_1' } }),
    item('r2', 'Mid soup', 10, { base: { sourceJobId: 'job_1' } }),
    { ...item('d1', 'Draft soup', 30), status: 'draft' } as ContentItem,
  ])

const renderQueue = (search = '', state?: unknown) => {
  const router = createMemoryRouter(
    [
      { path: '/review', element: <ReviewQueue /> },
      { path: '/review/:id', element: <p>Detail</p> },
    ],
    { initialEntries: [{ pathname: '/review', search, state }] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const cardTitles = () =>
  within(screen.getByRole('list', { name: 'Items in review' }))
    .getAllByRole('link')
    .map((l) => l.textContent)
const status = (id: string) => getContentItems().find((i) => i.id === id)!.status
const queueFilterDialog = () => screen.getByRole('dialog',{name:'Queue filters'})
const group = (name: string) => within(queueFilterDialog()).getByRole('radiogroup', { name })
async function openQueueFilters() { await userEvent.click(screen.getByRole('button',{name:/^Queue filters/})) }
async function closeQueueFilters() { await userEvent.click(within(queueFilterDialog()).getByRole('button',{name:/^Done/})) }

beforeEach(() => {
  resetByteStoreForTests()
  resetAssetsForTests()
  resetContentStoreForTests()
  resetSettingsForTests()
  resetFiltersForTests()
  setRole('admin')
})

describe('ReviewQueue summary', () => {
  it('counts the whole backlog in bands', () => {
    seed()
    renderQueue()
    const chips = within(screen.getByRole('list', { name: 'Backlog' })).getAllByRole('listitem')
    expect(chips.map((c) => c.textContent)).toEqual(['4 waiting', '1 overdue', '2 aging', '1 need attention'])
    expect(screen.getByText('Showing 4, oldest first.')).toBeInTheDocument()
    expect(cardTitles()).toEqual(['Old soup', 'Mid soup', 'Needs soup', 'New soup'])
  })

  it('an imageless restaurant is not flagged and reads No review flags', () => {
    const restaurant = initialContentItems().find((i) => i.kind === 'restaurant')! as ContentItem & {
      kind: 'restaurant'
    }
    resetContentStoreForTests([
      { ...restaurant, status: 'in_review', payload: { ...restaurant.payload, image: undefined } } as ContentItem,
    ])
    renderQueue()
    const card = screen.getByRole('link', { name: restaurant.payload.name }).closest('li')!
    expect(within(card).queryByText('No image')).toBeNull()
    expect(within(card).getByText('No review flags')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Backlog' })).getAllByRole('listitem').at(-1)).toHaveTextContent(
      '0 need attention',
    )
  })

  it('Start reviewing opens the first item of the current view', async () => {
    seed()
    const router = renderQueue('?source=import')
    await userEvent.click(screen.getByRole('button', { name: 'Start reviewing' }))
    expect(router.state.location.pathname).toBe('/review/r2')
  })
})

describe('ReviewQueue filters', () => {
  it('a chip sets the URL param, narrows the cards and keeps the backlog total', async () => {
    seed()
    const router = renderQueue()
    expect(screen.queryByRole('dialog',{name:'Queue filters'})).not.toBeInTheDocument()
    await openQueueFilters()
    expect(within(group('Age')).getByRole('radio', { name: /^Overdue/ })).toHaveTextContent('Overdue1')

    await userEvent.click(within(group('Age')).getByRole('radio', { name: /^Overdue/ }))
    expect(router.state.location.search).toBe('?age=overdue')
    expect(cardTitles()).toEqual(['Old soup'])
    expect(screen.getByText('Showing 1 of 4, oldest first.')).toBeInTheDocument()
    // Counts hold the other cuts: aging includes overdue as a filter.
    expect(within(group('Age')).getByRole('radio', { name: /^Aging/ })).toHaveTextContent('Aging3')
    expect(within(group('Source')).getByRole('radio', { name: /^From import/ })).toHaveTextContent('From import0')
    await closeQueueFilters()
    expect(screen.getByRole('button',{name:/^Queue filters/})).toHaveFocus()
  })

  it('ignores an invalid value', async () => {
    seed()
    renderQueue('?age=bogus')
    expect(cardTitles()).toHaveLength(4)
    await openQueueFilters()
    expect(within(group('Age')).getByRole('radio', { name: /^All/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('Clear removes the page-local cuts but keeps the order', async () => {
    seed()
    const router = renderQueue('?age=aging&source=import&order=newest')
    expect(cardTitles()).toEqual(['Mid soup'])
    await openQueueFilters()
    await userEvent.click(within(queueFilterDialog()).getByRole('button', { name: 'Clear' }))
    await closeQueueFilters()
    expect(router.state.location.search).toBe('?order=newest')
    expect(cardTitles()).toHaveLength(4)
  })

  it('keeps queue choices in a modal and supports keyboard navigation', async () => {
    seed()
    const router=renderQueue()
    expect(screen.queryByRole('radiogroup',{name:'Age'})).not.toBeInTheDocument()
    await openQueueFilters()
    const radios=within(group('Age'))
    radios.getByRole('radio',{name:/^All/}).focus()
    await userEvent.keyboard('{End}')
    expect(router.state.location.search).toContain('age=')
    expect(radios.getAllByRole('radio').at(-1)).toHaveFocus()
    await closeQueueFilters()
    expect(screen.queryByRole('dialog',{name:'Queue filters'})).not.toBeInTheDocument()
    expect(screen.getByRole('button',{name:/^Queue filters/})).toHaveFocus()
  })

  it('the order toggle sets order=newest and reverses the cards', async () => {
    seed()
    const router = renderQueue()
    await userEvent.click(screen.getByRole('button', { name: 'Oldest first' }))
    expect(router.state.location.search).toBe('?order=newest')
    expect(cardTitles()).toEqual(['New soup', 'Needs soup', 'Mid soup', 'Old soup'])
    expect(screen.getByRole('button', { name: 'Newest first' })).toBeInTheDocument()
  })
})

describe('Review status lanes',()=>{
  it('only renders the chosen list, and approved items open existing publishing checks',async()=>{
    resetContentStoreForTests([item('r1','Waiting soup',4),{...item('p1','Approved soup',2),status:'approved'} as ContentItem])
    const router=renderQueue()
    expect(screen.queryByRole('link',{name:'Approved soup'})).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button',{name:/Ready to publish/}))
    expect(router.state.location.search).toContain('stage=publish')
    expect(screen.queryByRole('link',{name:'Waiting soup'})).not.toBeInTheDocument()
    const approved=within(screen.getByRole('list',{name:'Items ready to publish'}))
    expect(approved.getByRole('link',{name:'Approved soup'})).toHaveAttribute('href','/review/p1')
    expect(approved.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Approve selected'})).not.toBeInTheDocument()
    await userEvent.click(approved.getByRole('link',{name:'Approved soup'}))
    expect(router.state.location.pathname).toBe('/review/p1')
  })
  it('search filters visible rows within a lane',async()=>{
    seed();renderQueue()
    await userEvent.type(screen.getByRole('searchbox',{name:'Search review items'}),'Old soup')
    expect(cardTitles()).toEqual(['Old soup'])
  })
})

describe('ReviewQueue bulk approve', () => {
  it('approves the selected items and says so', async () => {
    seed()
    renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Mid soup' }))
    const bar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(within(bar).getByText('2 selected')).toBeInTheDocument()

    await userEvent.click(within(bar).getByRole('button', { name: 'Approve selected' }))
    expect(status('r1')).toBe('approved')
    expect(status('r2')).toBe('approved')
    expect(cardTitles()).toEqual(['Needs soup', 'New soup'])
    expect(screen.getByRole('status')).toHaveTextContent('Approved 2 items.')
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
  })

  it('acts only on selected items still visible', async () => {
    seed()
    renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select New soup' }))
    await openQueueFilters()
    await userEvent.click(within(group('Source')).getByRole('radio', { name: /^From import/ }))
    await closeQueueFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }))
    expect(status('r4')).toBe('approved')
    expect(status('r1')).toBe('in_review')
  })

  it('asks first when a selected item has flags, then approves anyway', async () => {
    seed()
    renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Needs soup' }))
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }))

    const bar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(bar).toHaveTextContent('1 of 2 has flags — approve anyway?')
    expect(status('r3')).toBe('in_review')

    await userEvent.click(within(bar).getByRole('button', { name: 'Approve anyway' }))
    expect(status('r1')).toBe('approved')
    expect(status('r3')).toBe('approved')
    expect(screen.getByRole('status')).toHaveTextContent('Approved 2 items.')
  })

  it('the confirm moves focus to its message, not to Approve anyway', async () => {
    seed()
    renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Needs soup' }))
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }))
    expect(screen.getByText('1 of 2 has flags — approve anyway?')).toHaveFocus()
    // A second Enter lands on nothing that approves.
    await userEvent.keyboard('{Enter}')
    expect(status('r3')).toBe('in_review')

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Approve selected' })).toHaveFocus()
  })

  it('changing the selection closes the confirm until Approve is pressed again', async () => {
    resetContentStoreForTests([
      item('r1', 'Old soup', 20),
      item('r3', 'Needs soup', 5, { payload: { description: '' } }),
      item('r5', 'Bare soup', 6, { payload: { description: '' } }),
    ])
    renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Needs soup' }))
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }))
    expect(screen.getByText(/has flags — approve anyway\?/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Needs soup' }))
    expect(screen.queryByText(/approve anyway\?/)).toBeNull()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Bare soup' }))
    expect(screen.queryByText(/approve anyway\?/)).toBeNull()
    // Re-selecting the item the confirm was first about does not bring it back either.
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Needs soup' }))
    expect(screen.queryByText(/approve anyway\?/)).toBeNull()
    expect(screen.getByText('3 selected')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }))
    expect(screen.getByText('2 of 3 have flags — approve anyway?')).toBeInTheDocument()
  })

  it('select all visible adds to, and removes from, the existing selection', async () => {
    seed()
    const router = renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await openQueueFilters()
    await userEvent.click(within(group('Source')).getByRole('radio', { name: /^From import/ }))
    await closeQueueFilters()
    await userEvent.click(screen.getByRole('checkbox', { name: '2 visible' }))
    expect(screen.getByRole('checkbox', { name: 'Select Mid soup' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select New soup' })).toBeChecked()

    await act(() => router.navigate('/review', { replace: true }))
    expect(screen.getByRole('checkbox', { name: 'Select Old soup' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select Mid soup' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select Needs soup' })).not.toBeChecked()

    await act(() => router.navigate('/review?source=import', { replace: true }))
    await userEvent.click(screen.getByRole('checkbox', { name: '2 visible' }))
    await act(() => router.navigate('/review', { replace: true }))
    expect(screen.getByRole('checkbox', { name: 'Select Old soup' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select Mid soup' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select New soup' })).not.toBeChecked()
  })

  it('Review flagged opens the first flagged selected item', async () => {
    seed()
    const router = renderQueue()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Old soup' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Needs soup' }))
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }))
    await userEvent.click(screen.getByRole('button', { name: 'Review flagged' }))
    expect(router.state.location.pathname).toBe('/review/r3')
    expect(status('r3')).toBe('in_review')
  })

  it('an editor gets no checkboxes and no bulk bar', () => {
    seed()
    setRole('editor')
    renderQueue()
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    expect(cardTitles()).toHaveLength(4)
    expect(screen.getByRole('link', { name: 'Old soup' })).toHaveAttribute('href', '/review/r1')
  })
})

describe('ReviewQueue keyboard', () => {
  it('j moves to the next card and x toggles its selection', async () => {
    seed()
    renderQueue()
    screen.getByRole('link', { name: 'Old soup' }).focus()
    await userEvent.keyboard('j')
    expect(screen.getByRole('link', { name: 'Mid soup' })).toHaveFocus()
    await userEvent.keyboard('k')
    expect(screen.getByRole('link', { name: 'Old soup' })).toHaveFocus()
    await userEvent.keyboard('j')
    await userEvent.keyboard('x')
    expect(screen.getByRole('checkbox', { name: 'Select Mid soup' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select Old soup' })).not.toBeChecked()
  })

  it('works from a card checkbox too', async () => {
    seed()
    renderQueue()
    screen.getByRole('checkbox', { name: 'Select Old soup' }).focus()
    await userEvent.keyboard('x')
    expect(screen.getByRole('checkbox', { name: 'Select Old soup' })).toBeChecked()
    await userEvent.keyboard('j')
    expect(screen.getByRole('link', { name: 'Mid soup' })).toHaveFocus()
  })
})

describe('ReviewQueue empty states', () => {
  it('a filter-emptied view says so and never claims to be caught up', async () => {
    resetContentStoreForTests([item('r1', 'Fresh soup', 0)])
    const router = renderQueue('?age=overdue', { caughtUp: true, decided: { action: 'approved', title: 'X' } })
    expect(screen.getByText('Nothing matches these filters')).toBeInTheDocument()
    expect(screen.queryByText('All caught up')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear catalogue filters' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Clear queue filters' }))
    expect(router.state.location.search).toBe('')
    expect(cardTitles()).toEqual(['Fresh soup'])
  })

  it('a view emptied only by catalogue filters offers to clear them', async () => {
    resetContentStoreForTests([item('r1', 'Fresh soup', 0)])
    renderQueue()
    act(() => setFilters({ kind: 'hack' }))
    expect(screen.getByText('Nothing matches these filters')).toBeInTheDocument()
    expect(screen.getByText(/Catalogue filters, set under Filters, are also hiding items/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear queue filters' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Clear catalogue filters' }))
    expect(cardTitles()).toEqual(['Fresh soup'])
  })

  it('shows All caught up when told so and nothing is in review', () => {
    resetContentStoreForTests([{ ...item('r1', 'Done soup', 2), status: 'approved' } as ContentItem])
    renderQueue('', { caughtUp: true, decided: { action: 'approved', title: 'Done soup' } })
    expect(screen.getByText('All caught up')).toBeInTheDocument()
    expect(screen.getByText('Approved Done soup.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start reviewing' })).toBeNull()
  })

  it('without that state, an empty queue just says nothing is waiting', () => {
    resetContentStoreForTests([])
    renderQueue()
    expect(screen.getByText('Nothing waiting on review.')).toBeInTheDocument()
    expect(screen.queryByText('All caught up')).toBeNull()
  })
})
