import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Studio } from '@/screens/Studio'
import { StudioStyle } from '@/screens/StudioStyle'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetAssetsForTests } from '@/state/assetStore'
import type { Asset } from '@/models/asset'
import { resetGenerationForTests } from '@/state/generationStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { initialContentItems } from '@/lib/hydrate'
import { titleFor } from '@/lib/contentDisplay'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')!

const renderStudio = (path = '/studio') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Studio />
    </MemoryRouter>,
  )

beforeEach(() => {
  resetContentStoreForTests()
  resetAssetsForTests()
  resetGenerationForTests()
  resetByteStoreForTests()
})

describe('Studio', () => {
  it('opens on an empty wall with a composer, and the simulated notice', () => {
    renderStudio()
    expect(screen.getByText('What do you want to picture?')).toBeInTheDocument()
    expect(screen.getByText('Image generation is unavailable.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled()
  })

  it('has the four rooms as tabs', () => {
    renderStudio()
    const tabs = screen.getByRole('navigation', { name: 'Studio' })
    for (const name of ['Catalogue', 'Needs an image', 'Library', 'Style']) {
      expect(tabs).toHaveTextContent(name)
    }
  })

  it('starts from an item when the URL names one, with its record filled in', () => {
    renderStudio(`/studio?item=${recipe.id}`)
    expect((screen.getByLabelText('Dish') as HTMLInputElement).value.trim().length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: new RegExp(`For\\s*${titleFor(recipe)}`) })).toBeInTheDocument()
  })

  it('makes four images from a typed dish and opens one in the inspector', async () => {
    renderStudio()
    await userEvent.type(screen.getByLabelText('Dish'), 'Lemon herb salmon')
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }))
    const wall = await screen.findByRole('region', { name: 'Generated images' }, { timeout: 4000 })
    const tiles = await screen.findAllByRole('button', { name: /^Run 1, image/ }, { timeout: 4000 })
    expect(tiles).toHaveLength(4)
    expect(wall).toBeInTheDocument()

    await userEvent.click(tiles[2])
    expect(screen.getByRole('complementary', { name: 'Image 3' })).toBeInTheDocument()
    // No item chosen: it can be saved, not placed on a record.
    expect(screen.getByRole('button', { name: 'Save to library' })).toBeDisabled()
  }, 15000)

  it('puts an image on the chosen item only after the checks and alt text', async () => {
    renderStudio(`/studio?item=${recipe.id}`)
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }))
    const tiles = await screen.findAllByRole('button', { name: /^Run 1, image/ }, { timeout: 4000 })
    await userEvent.click(tiles[0])

    const use = screen.getByRole('button', { name: /Use option 1/ })
    expect(use).toBeDisabled()
    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box)
    await userEvent.click(use)

    await screen.findByText(/Saved to/, undefined, { timeout: 4000 })
    const saved = getContentItems().find((i) => i.id === recipe.id)!
    expect(saved.payload.image).toMatch(/^asset:/)
  }, 20000)
})

describe('Studio: the library on the wall', () => {
  const saved = (id: string, alt: string): Asset => ({
    id,
    state: 'library',
    alt,
    mime: 'image/webp',
    width: 1024,
    height: 768,
    bytes: 10,
    imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'sample', seed: 0 },
    tags: [],
    createdAt: '2026-09-01T00:00:00.000Z',
    createdBy: 'admin',
  })

  it('shows what is already saved, so the Studio is never an empty wall', () => {
    resetAssetsForTests([saved('a1', 'A bowl of salad'), saved('a2', 'A pizza')])
    renderStudio()
    expect(screen.getByRole('region', { name: 'From the library' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Library image: A bowl of salad' })).toBeInTheDocument()
  })

  it('opens a saved image in the inspector, and links on to the library', async () => {
    resetAssetsForTests([saved('a1', 'A bowl of salad')])
    renderStudio()
    await userEvent.click(screen.getByRole('button', { name: 'Library image: A bowl of salad' }))
    expect(screen.getByRole('complementary', { name: 'Library image' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/media')
  })

  it('says nothing about a library when it is empty', () => {
    renderStudio()
    expect(screen.queryByRole('region', { name: 'From the library' })).toBeNull()
  })
})

describe('StudioStyle', () => {
  it('shows the rules and an example prompt, read-only', () => {
    render(
      <MemoryRouter>
        <StudioStyle />
      </MemoryRouter>,
    )
    expect(screen.getByText('One dish, one vessel')).toBeInTheDocument()
    expect(screen.getByText(/The exact prompt, for an example/)).toBeInTheDocument()
    expect(screen.getByText(/Lemon herb salmon/)).toBeInTheDocument()
  })
})
