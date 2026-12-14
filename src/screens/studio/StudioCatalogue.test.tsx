import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { StudioCatalogue } from './StudioCatalogue'
import type { ContentItem } from '@/models/content'
import type { Asset } from '@/models/asset'

const fixtures = vi.hoisted(() => ({
  items: [] as unknown as ContentItem[],
  assets: [] as Asset[],
  reviews: {} as Record<string, { approvedAssetId?: string; flagged?: boolean; inReview?: boolean }>,
}))
vi.mock('@/state/contentStore', () => ({ useContentItems: () => fixtures.items }))
vi.mock('@/state/assetStore', () => ({ useAssets: () => fixtures.assets }))
vi.mock('@/state/studioReviews', () => ({ useStudioReviews: () => fixtures.reviews }))
vi.mock('@/components/AppImage', () => ({ AppImage: () => null }))
vi.mock('@/lib/hydrate', () => ({ restaurantForHack: () => undefined, restaurants: [] }))

const base = { status: 'draft', author: 'Editor', createdAt: '', updatedAt: '' } as const
const item = (id: string, title: string, image?: string): ContentItem =>
  ({ ...base, id, kind: 'recipe', payload: { title, image, category: 'Lunch' } }) as unknown as ContentItem
const asset = (id: string, model = ''): Asset =>
  ({ id, imageSource: model ? { kind: 'generated', model } : { kind: 'uploaded' } }) as Asset
const mount = () => {
  const result = render(<MemoryRouter initialEntries={['/studio']}><StudioCatalogue /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'List' }))
  return result
}
const row = (name: string) => screen.getByRole('row', { name: new RegExp(name) })

beforeEach(() => {
  fixtures.items = [
    { ...base, id: 'ignored', kind: 'restaurant', payload: { id: 'ignored', name: 'Restaurant directory', location: '', cuisine: '', hours: '' } },
    item('fresh-bowl', 'Fresh Bowl', 'asset:generated-bowl'),
    item('h/o g', 'Herb Omelette', '/img/omelette.webp'),
    item('taco', 'Tacolicious'),
    item('soup', 'Tomato Soup', 'asset:mock-soup'),
    { ...base, id: 'stack', kind: 'hack', payload: { title: 'Chicken Stack', restaurant: 'Popeyes', category: 'Lunch' } } as unknown as ContentItem,
  ]
  fixtures.assets = [asset('generated-bowl'), asset('mock-soup', 'mock')]
  fixtures.reviews = { 'fresh-bowl': { approvedAssetId: 'generated-bowl' }, stack: { flagged: true }, taco: { inReview: true } }
})

describe('StudioCatalogue', () => {
  it('shows real coverage separately from approval, without restaurant records or mock image coverage', () => {
    mount()
    expect(screen.getByRole('heading', { name: 'Image catalogue' })).toBeInTheDocument()
    expect(screen.queryByText('Restaurant directory')).not.toBeInTheDocument()
    expect(within(row('Fresh Bowl')).getByText('Approved')).toBeInTheDocument()
    expect(within(row('Herb Omelette')).getByText('In review')).toBeInTheDocument()
    expect(within(row('Tomato Soup')).getByText('Needs image')).toBeInTheDocument()
    expect(within(row('Tomato Soup')).getByText('Placeholder')).toBeInTheDocument()
    expect(within(row('Chicken Stack')).getByText('Flagged')).toBeInTheDocument()
    expect(within(row('Tacolicious')).getByText('In review')).toBeInTheDocument()
    expect(screen.getByText('2 of 5 dishes have an image')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Herb Omelette' })).toHaveAttribute('href', '/studio/advanced/h%2Fo%20g')
  })

  it('distinguishes a simulated approval from real image coverage and sign-off', () => {
    fixtures.reviews.soup = { approvedAssetId: 'mock-soup' }
    mount()
    expect(within(row('Tomato Soup')).getByText('Approved (preview)')).toBeInTheDocument()
    expect(screen.getByText('2 of 5 dishes have an image')).toBeInTheDocument()
    expect(screen.getByText('20% of the catalogue approved')).toBeInTheDocument()
  })

  it('suggests replacing a demo image even if it has an approval record', () => {
    fixtures.items = [item('soup', 'Tomato Soup', 'asset:mock-soup')]
    fixtures.reviews.soup = { approvedAssetId: 'mock-soup' }
    mount()
    expect(screen.getByRole('link', { name: 'Create image' })).toHaveAttribute('href', '/studio/advanced/soup')
  })

  it('combines status, meal type, restaurant and search and recovers from no results', async () => {
    const user = userEvent.setup()
    mount()
    await user.selectOptions(screen.getByLabelText('Meal type'), 'hack')
    await user.selectOptions(screen.getByLabelText('Restaurant'), 'Popeyes')
    await user.click(screen.getByRole('button', { name: /flagged/i }))
    expect(row('Chicken Stack')).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Fresh Bowl/ })).not.toBeInTheDocument()
    await user.type(screen.getByRole('searchbox'), 'pizza')
    expect(screen.getByText('No matching dishes')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(row('Fresh Bowl')).toBeInTheDocument()
  })

  it('sorts a column both ways and paginates without dropping entries', async () => {
    const user = userEvent.setup()
    fixtures.items = Array.from({ length: 25 }, (_, i) => item(String(i), `Dish ${String(i + 1).padStart(2, '0')}`))
    mount()
    expect(screen.getAllByRole('row')).toHaveLength(21)
    expect(screen.getByText('1–20 of 25 dishes')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('21–25 of 25 dishes')).toBeInTheDocument()
    expect(row('Dish 25')).toBeInTheDocument()
    const sort = screen.getByRole('button', { name: /^Dish$/ })
    await user.click(sort)
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Dish 01')
    await user.click(sort)
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Dish 25')
  })
})
