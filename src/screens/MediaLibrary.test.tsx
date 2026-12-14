import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { MediaLibrary } from '@/screens/MediaLibrary'
import { getAssets, resetAssetsForTests } from '@/state/assetStore'
import { resetContentStoreForTests } from '@/state/contentStore'
import { resetFiltersForTests, setFilters } from '@/state/filtersStore'
import { resetByteStoreForTests, type ByteStore } from '@/lib/assetBytes'
import { setRole } from '@/state/session'
import { initialContentItems } from '@/lib/hydrate'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem & { kind: 'recipe' }

const asset = (id: string, alt: string, bytes: number, day: number, imageSource: Asset['imageSource'], over: Partial<Asset> = {}): Asset => ({
  id,
  state: 'library',
  alt,
  mime: 'image/png',
  width: 1024,
  height: 768,
  bytes,
  imageSource,
  tags: [],
  createdAt: `2026-09-0${day}T00:00:00.000Z`,
  createdBy: 'admin',
  ...over,
})

/** Newest first: Chicken (live-used), Salmon (draft-used), Toast (unused),
 * and a path photograph with no alt text (unused). */
const seedAssets = () =>
  resetAssetsForTests([
    asset('g_live', 'Chicken bowl', 3000, 5, { kind: 'generated', prompt: 'a bowl', template: 'recipe', model: 'mock', seed: 7, referenceIds: ['gone'] }, { tags: ['lunch'] }),
    asset('u_draft', 'Salmon plate', 50_000, 4, { kind: 'uploaded', filename: 'salmon.jpg', rightsConfirmedBy: 'admin', rightsConfirmedAt: '2026-09-04T00:00:00.000Z' }),
    asset('p_free', 'Toast stack', 1000, 3, { kind: 'photograph' }),
    asset('n_free', '', 20_000, 2, { kind: 'path' }),
    asset('v1', 'Hidden variant', 1, 6, { kind: 'photograph' }, { state: 'provisional' }),
  ])

const using = (id: string, title: string, image: string, status: ContentItem['status']): ContentItem =>
  ({ ...recipe, id, status, payload: { ...recipe.payload, title, image: assetRef(image) } }) as ContentItem

const seedContent = (extra: ContentItem[] = []) =>
  resetContentStoreForTests([using('r_live', 'Live soup', 'g_live', 'published'), using('r_draft', 'Draft soup', 'u_draft', 'draft'), ...extra])

const renderMedia = (search = '') => {
  const router = createMemoryRouter(
    [
      { path: '/media', element: <MediaLibrary /> },
      { path: '/content/:kind/:id', element: <p>Editor</p> },
    ],
    { initialEntries: [`/media${search}`] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const tiles = () =>
  within(screen.getByRole('list', { name: 'Images' }))
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label'))
/** The filter options live in a menu now; open it before reaching for them. */
const openFilters = async () => {
  if (!screen.queryByRole('group', { name: 'Image filters' })) {
    await userEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  }
}
const group = (name: string) => screen.getByRole('radiogroup', { name })
const dialog = () => screen.getByRole('dialog', { name: 'Image details' })
const ids = () => getAssets().map((a) => a.id)

beforeEach(() => {
  resetByteStoreForTests()
  resetFiltersForTests()
  seedAssets()
  seedContent()
  setRole('admin')
})

describe('MediaLibrary summary and filters', () => {
  it('counts the whole library and never shows provisional variants', () => {
    renderMedia()
    expect(screen.getByText('4 images')).toBeInTheDocument()
    expect(screen.getByText(/Arrows or J\/K/)).toBeInTheDocument()
    expect(tiles()).toEqual([
      'Chicken bowl (Generated)',
      'Salmon plate (Uploaded)',
      'Toast stack (Photograph)',
      'Image with no alt text (Photograph)',
    ])
  })

  it('a source chip sets ?source=uploaded, with counts', async () => {
    const router = renderMedia()
    await openFilters()
    expect(within(group('Source')).getByRole('radio', { name: /^Photograph/ })).toHaveTextContent('Photograph2')
    await userEvent.click(within(group('Source')).getByRole('radio', { name: /^Uploaded/ }))
    expect(router.state.location.search).toBe('?source=uploaded')
    expect(tiles()).toEqual(['Salmon plate (Uploaded)'])
    expect(screen.getByText('1 of 4 images')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove filter: Uploaded' })).toBeInTheDocument()
    expect(within(group('Usage')).getByRole('radio', { name: /^Unused/ })).toHaveTextContent('Unused0')
  })

  it('ignores an invalid source', async () => {
    renderMedia('?source=bogus')
    await openFilters()
    expect(tiles()).toHaveLength(4)
    expect(within(group('Source')).getByRole('radio', { name: /^Any/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('search narrows by alt text and tags, into q', async () => {
    const router = renderMedia()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search images' }), 'salmon')
    expect(router.state.location.search).toBe('?q=salmon')
    expect(tiles()).toEqual(['Salmon plate (Uploaded)'])
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search images' }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search images' }), 'LUNCH')
    expect(tiles()).toEqual(['Chicken bowl (Generated)'])
  })

  it('sort largest orders by bytes', async () => {
    const router = renderMedia()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort' }), 'largest')
    expect(router.state.location.search).toBe('?sort=largest')
    expect(tiles()).toEqual([
      'Salmon plate (Uploaded)',
      'Image with no alt text (Photograph)',
      'Chicken bowl (Generated)',
      'Toast stack (Photograph)',
    ])
  })

  it('Missing alt text toggles alt=missing', async () => {
    const router = renderMedia()
    await openFilters()
    const chip = screen.getByRole('button', { name: /^Missing alt text/ })
    await userEvent.click(chip)
    expect(router.state.location.search).toBe('?alt=missing')
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(tiles()).toEqual(['Image with no alt text (Photograph)'])
  })
})

describe('MediaLibrary inspector', () => {
  it('a tile opens it in the URL; Escape closes and returns focus to the tile', async () => {
    const router = renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Toast stack (Photograph)' }))
    expect(router.state.location.search).toBe('?asset=p_free')
    expect(screen.getByRole('heading', { name: 'Image details' })).toHaveFocus()
    expect(within(dialog()).getByText('Not used by any item')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Toast stack (Photograph)' })).toHaveFocus()
  })

  it('an unknown or provisional id is treated as closed', () => {
    renderMedia('?asset=v1')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Next and Previous step through the current order', async () => {
    const router = renderMedia('?asset=g_live')
    expect(within(dialog()).getByRole('button', { name: 'Previous image' })).toBeDisabled()
    expect(within(dialog()).getByText('Reference deleted')).toBeInTheDocument()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Next image' }))
    expect(router.state.location.search).toBe('?asset=u_draft')
    expect(within(dialog()).getByText('Rights confirmed by admin on', { exact: false })).toBeInTheDocument()
    const used = within(dialog()).getByRole('link', { name: 'Draft soup' })
    expect(used).toHaveAttribute('href', '/content/recipes/r_draft')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Previous image' }))
    expect(router.state.location.search).toBe('?asset=g_live')
  })

  it('an editor can edit alt text, and the tile follows', async () => {
    setRole('editor')
    renderMedia('?asset=p_free')
    const field = within(dialog()).getByRole('textbox', { name: 'Alt text' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Toast tower')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save' }))
    expect(within(dialog()).getByText('Saved')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Toast tower (Photograph)' })).toBeInTheDocument()
    expect(getAssets().find((a) => a.id === 'p_free')!.alt).toBe('Toast tower')
  })

  it('refuses empty alt text', async () => {
    renderMedia('?asset=p_free')
    await userEvent.clear(within(dialog()).getByRole('textbox', { name: 'Alt text' }))
    expect(within(dialog()).getByText('Alt text is required.')).toBeInTheDocument()
    expect(within(dialog()).getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('an unsaved edit holds Next and Escape behind save or discard', async () => {
    const router = renderMedia('?asset=g_live')
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Alt text' }), ' with rice')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Next image' }))
    expect(router.state.location.search).toBe('?asset=g_live')
    expect(screen.getByText('Save changes to alt text?')).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(router.state.location.search).toBe('?asset=g_live')

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Discard' }))
    expect(router.state.location.search).toBe('')
    expect(getAssets().find((a) => a.id === 'g_live')!.alt).toBe('Chicken bowl')
  })

  it('Save in the prompt saves, then moves on', async () => {
    const router = renderMedia('?asset=g_live')
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Alt text' }), ' with rice')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Next image' }))
    await userEvent.click(within(screen.getByText('Save changes to alt text?').parentElement!).getByRole('button', { name: 'Save' }))
    expect(router.state.location.search).toBe('?asset=u_draft')
    expect(getAssets().find((a) => a.id === 'g_live')!.alt).toBe('Chicken bowl with rice')
  })
})

describe('MediaLibrary delete', () => {
  it('an admin deletes an unused image after confirming', async () => {
    const router = renderMedia('?asset=p_free')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete image' }))
    expect(within(dialog()).getByText("Delete permanently? This can't be undone.")).toBeInTheDocument()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Deleted 1 image.'))
    expect(ids()).not.toContain('p_free')
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('list', { name: 'Images' })).toHaveFocus()
  })

  it('in-use and live images explain why, with no delete button', () => {
    renderMedia('?asset=u_draft')
    expect(within(dialog()).getByText('Used by 1 item — point them at another image before deleting.')).toBeInTheDocument()
    expect(within(dialog()).queryByRole('button', { name: 'Delete image' })).toBeNull()
  })

  it('live content blocks delete with its own remedy', () => {
    renderMedia('?asset=g_live')
    expect(within(dialog()).getByText('Live content uses this image — unpublish it first.')).toBeInTheDocument()
    expect(within(dialog()).queryByRole('button', { name: 'Delete image' })).toBeNull()
  })

  it('an editor sees no delete and no Select', () => {
    setRole('editor')
    renderMedia('?asset=p_free')
    expect(within(dialog()).queryByRole('button', { name: 'Delete image' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()
  })
})

describe('MediaLibrary bulk delete', () => {
  it('deletes only the unused images in the selection', async () => {
    renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Toast stack' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Salmon plate' }))
    const bar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(bar).toHaveTextContent('2 selected · 1 in use will be kept')

    await userEvent.click(within(bar).getByRole('button', { name: 'Delete 1 unused' }))
    expect(screen.getByText('Delete 1 image permanently? 1 in use will be kept.')).toHaveFocus()
    await userEvent.click(within(bar).getByRole('button', { name: 'Delete 1' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Deleted 1 image.'))
    expect(ids()).toEqual(['g_live', 'u_draft', 'n_free', 'v1'])
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
  })

  it('an image that goes live after selection is kept', async () => {
    renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Toast stack' }))
    expect(screen.getByRole('button', { name: 'Delete 1 unused' })).toBeEnabled()
    act(() => seedContent([using('r_new', 'New soup', 'p_free', 'published')]))
    expect(screen.getByRole('button', { name: 'Delete 0 unused' })).toBeDisabled()
    expect(ids()).toContain('p_free')
  })

  it('select all visible, and Done clears the selection', async () => {
    renderMedia('?usage=unused')
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all visible (2)' }))
    expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('2 selected')
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    expect(screen.getByRole('checkbox', { name: 'Select Toast stack' })).not.toBeChecked()
  })

  it('x toggles the focused tile and j moves on', async () => {
    renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    screen.getByRole('button', { name: 'Chicken bowl (Generated)' }).focus()
    await userEvent.keyboard('j')
    expect(screen.getByRole('button', { name: 'Salmon plate (Uploaded)' })).toHaveFocus()
    await userEvent.keyboard('x')
    expect(screen.getByRole('checkbox', { name: 'Select Salmon plate' })).toBeChecked()
  })
})

describe('MediaLibrary fix round', () => {
  /** A byte store whose removal waits until released, so a second click
   * lands while the first delete is still in flight. */
  const slowStore = () => {
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const remove = vi.fn(() => gate)
    const store: ByteStore = { kind: 'memory', put: async () => {}, get: async () => null, remove, keys: async () => [] }
    return { store, remove, release: () => release() }
  }

  it('route navigation with an unsaved alt edit asks first; Discard lets it through', async () => {
    const router = renderMedia('?asset=g_live')
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Alt text' }), ' with rice')
    await act(() => router.navigate('/content/recipes/r_live'))
    expect(router.state.location.pathname).toBe('/media')
    expect(screen.getByText('Save changes to alt text?')).toBeInTheDocument()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Discard' }))
    expect(router.state.location.pathname).toBe('/content/recipes/r_live')
    expect(getAssets().find((a) => a.id === 'g_live')!.alt).toBe('Chicken bowl')
  })

  it('Save lets a blocked navigation through after saving; Keep editing stays', async () => {
    const router = renderMedia('?asset=g_live')
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Alt text' }), ' with rice')
    await act(() => router.navigate('/content/recipes/r_live'))
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Keep editing' }))
    expect(screen.queryByText('Save changes to alt text?')).toBeNull()
    expect(router.state.location.pathname).toBe('/media')

    await act(() => router.navigate('/content/recipes/r_live'))
    const prompt = screen.getByText('Save changes to alt text?').parentElement!
    await userEvent.click(within(prompt).getByRole('button', { name: 'Save' }))
    expect(router.state.location.pathname).toBe('/content/recipes/r_live')
    expect(getAssets().find((a) => a.id === 'g_live')!.alt).toBe('Chicken bowl with rice')
  })

  it('warns before unload only while the alt text is dirty', async () => {
    renderMedia('?asset=g_live')
    const unload = () => {
      const e = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(unload()).toBe(false)
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Alt text' }), ' with rice')
    expect(unload()).toBe(true)
  })

  it('a whitespace-only change is not an edit', async () => {
    const router = renderMedia('?asset=g_live')
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Alt text' }), '  ')
    expect(within(dialog()).getByRole('button', { name: 'Save' })).toBeDisabled()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Next image' }))
    expect(router.state.location.search).toBe('?asset=u_draft')
    expect(screen.queryByText('Save changes to alt text?')).toBeNull()
  })

  it('Any removes the source and usage params', async () => {
    const router = renderMedia()
    await openFilters()
    await userEvent.click(within(group('Source')).getByRole('radio', { name: /^Uploaded/ }))
    expect(router.state.location.search).toBe('?source=uploaded')
    await userEvent.click(within(group('Source')).getByRole('radio', { name: /^Any/ }))
    expect(router.state.location.search).not.toContain('source')

    await userEvent.click(within(group('Usage')).getByRole('radio', { name: /^Unused/ }))
    expect(router.state.location.search).toBe('?usage=unused')
    await userEvent.click(within(group('Usage')).getByRole('radio', { name: /^Any/ }))
    expect(router.state.location.search).not.toContain('usage')
  })

  it('bulk delete moves focus to the notice', async () => {
    renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Toast stack' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1 unused' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Deleted 1 image.'))
    expect(screen.getByRole('status')).toHaveFocus()
  })

  it('closing an image that is filtered out moves focus to the page heading', async () => {
    renderMedia('?usage=unused&asset=g_live')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Studio', level: 1 })).toHaveFocus()
  })

  it('a double click on the bulk confirm deletes once', async () => {
    const slow = slowStore()
    resetByteStoreForTests(slow.store)
    renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Toast stack' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1 unused' }))
    const confirm = screen.getByRole('button', { name: 'Delete 1' })
    await userEvent.click(confirm)
    await userEvent.click(confirm)
    await act(async () => slow.release())
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Deleted 1 image.'))
    expect(slow.remove).toHaveBeenCalledTimes(1)
  })

  it('a double click on the single delete deletes once', async () => {
    const slow = slowStore()
    resetByteStoreForTests(slow.store)
    renderMedia('?asset=p_free')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete image' }))
    const confirm = within(dialog()).getByRole('button', { name: 'Delete' })
    await userEvent.click(confirm)
    await userEvent.click(confirm)
    await act(async () => slow.release())
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Deleted 1 image.'))
    expect(slow.remove).toHaveBeenCalledTimes(1)
  })

  it('a whitespace-only search box offers Clear, which empties it', async () => {
    renderMedia()
    const box = screen.getByRole('searchbox', { name: 'Search images' })
    expect(screen.queryByRole('button', { name: 'Clear library filters' })).toBeNull()
    await userEvent.type(box, '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Clear library filters' }))
    expect(box).toHaveValue('')
  })

  it('select-mode checkboxes are out of the tab order; the tile is the control', async () => {
    renderMedia()
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    expect(screen.getByRole('checkbox', { name: 'Select Toast stack' })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('button', { name: 'Toast stack (Photograph)' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('MediaLibrary empty states', () => {
  it('an empty library offers an upload', async () => {
    resetAssetsForTests([])
    renderMedia()
    expect(screen.getByText('No images yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Upload a photo' }))
    expect(screen.getByRole('dialog', { name: 'Upload an image' })).toBeInTheDocument()
  })

  it('a filter-emptied view offers to clear library filters', async () => {
    const router = renderMedia('?source=uploaded&alt=missing&sort=oldest')
    expect(screen.getByText('No images match these filters')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Clear library filters' }))
    expect(router.state.location.search).toBe('?sort=oldest')
    expect(tiles()).toHaveLength(4)
  })

  it('names catalogue filters when they are hiding images too', async () => {
    renderMedia()
    act(() => setFilters({ author: 'nobody' }))
    expect(screen.getByText(/Catalogue filters, set under Filters, are also hiding images/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear catalogue filters' }))
    expect(tiles()).toHaveLength(4)
  })
})
