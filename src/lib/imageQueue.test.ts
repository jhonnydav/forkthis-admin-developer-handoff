import { describe, expect, it } from 'vitest'
import { imageGapOf, imageQueue, requiredImageGaps } from '@/lib/imageQueue'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { initialContentItems } from '@/lib/hydrate'

const all = initialContentItems()
const recipe = all.find((i) => i.kind === 'recipe')!
const hack = all.find((i) => i.kind === 'hack')!
const restaurant = all.find((i) => i.kind === 'restaurant')!

const withImage = (item: ContentItem, image: string, status = item.status): ContentItem =>
  ({ ...item, status, payload: { ...item.payload, image } }) as ContentItem

const asset = (id: string, model: string): Asset => ({
  id,
  state: 'library',
  alt: 'alt',
  mime: 'image/svg+xml',
  width: 1024,
  height: 768,
  bytes: 1,
  imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model, seed: 1 },
  tags: [],
  createdAt: '2026-09-01T00:00:00.000Z',
  createdBy: 'admin',
})

describe('imageGapOf', () => {
  it('has no gap for a built-in image path', () => {
    expect(imageGapOf(withImage(recipe, '/img/x.webp'), [])).toBeNull()
  })

  it('treats empty and dangling asset references as none', () => {
    expect(imageGapOf(withImage(recipe, ''), [])).toBe('none')
    expect(imageGapOf(withImage(recipe, assetRef('gone')), [asset('other', 'gpt')])).toBe('none')
  })

  it('treats a mock-generated image as a placeholder, a real one as fine', () => {
    expect(imageGapOf(withImage(recipe, assetRef('m')), [asset('m', 'mock')])).toBe('simulated')
    expect(imageGapOf(withImage(recipe, assetRef('r')), [asset('r', 'gpt-image-1')])).toBeNull()
  })
})

describe('imageQueue', () => {
  const live = withImage(recipe, '', 'published')
  const draft = withImage(hack, '', 'draft')
  const optional = withImage(restaurant, '', 'published')
  const rows = imageQueue([draft, optional, live], [])

  it('puts live content first and optional restaurant images last', () => {
    expect(rows.map((r) => r.item.id)).toEqual([live.id, draft.id, optional.id])
    expect(rows[0].reason).toBe('Live with no image')
    expect(rows[2].required).toBe(false)
  })

  it('counts only the images that are required', () => {
    expect(requiredImageGaps(rows)).toBe(2)
  })

  it('leaves items that already have a photo out entirely', () => {
    expect(imageQueue([withImage(recipe, '/img/x.webp')], [])).toEqual([])
  })
})
