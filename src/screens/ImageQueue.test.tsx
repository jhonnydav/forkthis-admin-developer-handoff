import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ImageQueue } from '@/screens/ImageQueue'
import { dispatchContent, getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetGenerationForTests } from '@/state/generationStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem
const noImage = {
  ...recipe,
  id: 'content_recipe_noimg',
  status: 'published',
  payload: { ...recipe.payload, title: 'Plain Lentil Soup', image: '' },
} as ContentItem

const renderQueue = () =>
  render(
    <MemoryRouter>
      <ImageQueue />
    </MemoryRouter>,
  )

beforeEach(() => {
  resetContentStoreForTests([noImage])
  resetAssetsForTests()
  resetGenerationForTests()
  resetByteStoreForTests()
})

describe('ImageQueue', () => {
  it('lists an item with no image, live and required, with a Generate action', () => {
    renderQueue()
    expect(screen.getByText('Plain Lentil Soup')).toBeInTheDocument()
    expect(screen.getByText('Live with no image')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Generate/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Required/ })).toHaveTextContent('1')
  })

  it('says so when every item has an image', () => {
    resetContentStoreForTests([{ ...noImage, payload: { ...noImage.payload, image: '/img/x.webp' } } as ContentItem])
    renderQueue()
    expect(screen.getByText('Every item has an image.')).toBeInTheDocument()
  })

  it('opens the studio for that item, and using an option saves it on the item', async () => {
    renderQueue()
    await userEvent.click(screen.getByRole('button', { name: /Generate/ }))
    expect(screen.getByRole('dialog', { name: /Image studio — Plain Lentil Soup/ })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Generate 4 options/ }))
    const options = await screen.findAllByRole('button', { name: /^Option \d/ }, { timeout: 4000 })
    await userEvent.click(options[0])
    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box)
    await userEvent.click(screen.getByRole('button', { name: /Use option 1/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Replace image' }))

    await screen.findByText(/placeholder image was added to/i, undefined, { timeout: 4000 })
    const saved = getContentItems().find((i) => i.id === noImage.id)!
    expect(saved.payload.image).toMatch(/^asset:/)
    // Simulated, so it is still a gap — the row stays and the notice says why.
    expect(screen.getByText(/stays in this list until a real image/)).toBeInTheDocument()
  }, 20000)

  it('still lets a draft be saved the normal way', () => {
    dispatchContent({ type: 'save', item: { ...noImage, status: 'draft' } as ContentItem })
    renderQueue()
    expect(screen.getByText('Needs an image before it can be published')).toBeInTheDocument()
  })
})
