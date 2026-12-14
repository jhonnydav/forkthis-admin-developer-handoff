import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ContentList } from './ContentList'
import { initialContentItems } from '@/lib/hydrate'
import { resetContentStoreForTests } from '@/state/contentStore'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetFiltersForTests } from '@/state/filtersStore'
import { setRole } from '@/state/session'

const recipe = initialContentItems().find(item => item.kind === 'recipe')!
beforeEach(() => {
  resetAssetsForTests()
  resetFiltersForTests()
  setRole('admin')
  resetContentStoreForTests(Array.from({ length: 25 }, (_, i) => ({
    ...recipe, id: 'catalogue-' + i, status: 'draft', payload: { ...recipe.payload, title: 'Dish ' + String(i + 1).padStart(2, '0') },
  })))
})
const mount = () => render(<MemoryRouter initialEntries={['/content/recipes']}><Routes><Route path="/content/:kind" element={<ContentList />} /></Routes></MemoryRouter>)

describe('Content catalogue', () => {
  it('searches inline and starts creation in the selected section', async () => {
    const user = userEvent.setup()
    mount()
    expect(screen.getByRole('link', { name: /Create content/ })).toHaveAttribute('href', '/create?kind=recipes')
    const search = screen.getByRole('searchbox', { name: 'Search content by title' })
    await user.type(search, 'Dish 09')
    expect(search).toHaveValue('Dish 09')
    expect(screen.getByRole('status')).toHaveTextContent('1–1 of 1 items')
    await user.click(screen.getByRole('link', { name: /Fast hacks/i }))
    expect(screen.getByRole('link', { name: /Create content/ })).toHaveAttribute('href', '/create?kind=hacks')
  })

  it('pages the catalogue and makes off-page selection inert', async () => {
    const user = userEvent.setup()
    mount()
    expect(screen.getByRole('heading', { name: 'Content' })).toBeVisible()
    expect(screen.getAllByRole('table', { name: 'Recipes results' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /^(List|Grid)$/ })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('1–20 of 25 items')
    await user.click(screen.getByRole('checkbox', { name: 'Select all visible items' }))
    expect(screen.getByText('20 selected')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('status')).toHaveTextContent('21–25 of 25 items')
    expect(screen.queryByText('20 selected')).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select all visible items' })).not.toBeChecked()
  })
  it('keeps one list with editor and image workspace links', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: /^Filters/ }))
    expect(screen.getByRole('radio', { name: /Ready to publish/ })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    const cards = screen.getByRole('table', { name: 'Recipes results' })
    expect(within(cards).getAllByRole('link', { name: /Open image/ })[0]).toHaveAttribute('href', '/create/recipes/catalogue-0?step=photo')
    expect(within(cards).getByRole('link', { name: 'Dish 01' })).toHaveAttribute('href', '/content/recipes/catalogue-0')
  })
})

describe('Content summary, actions and filter panel', () => {
  it('summarises the catalogue and filters from a side panel', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByText('Content overview'))
    expect(screen.getByRole('region', { name: 'Content at a glance' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: /^Filters/ }))
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'Dish 03')
    await user.click(screen.getByRole('button', { name: /Show results/ }))
    expect(screen.getByRole('status')).toHaveTextContent('1–1 of 1 items')
    expect(screen.getByRole('button', { name: /Search\s*Dish 03/ })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('status')).toHaveTextContent('1–20 of 25 items')
  })
})
