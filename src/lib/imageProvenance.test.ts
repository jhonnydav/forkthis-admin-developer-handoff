import { describe, expect, it } from 'vitest'
import { PROVENANCE_LABEL, assetOf, checksFor, imageProvenanceOf } from '@/lib/imageProvenance'
import { assetRef, type Asset } from '@/models/asset'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const items = initialContentItems()
const recipe = items.find((i) => i.kind === 'recipe')! as ContentItem
const restaurant = items.find((i) => i.kind === 'restaurant')! as ContentItem

const asset = (over: Partial<Asset> = {}): Asset => ({
  id: 'asset_1',
  state: 'library',
  alt: 'a bowl',
  mime: 'image/svg+xml',
  width: 1024,
  height: 768,
  bytes: 900,
  imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1 },
  tags: [],
  createdAt: '2026-09-08T00:00:00.000Z',
  createdBy: 'admin.user',
  ...over,
})

const withImage = (item: ContentItem, image: string | undefined): ContentItem =>
  ({ ...item, payload: { ...item.payload, image } }) as ContentItem

describe('imageProvenanceOf', () => {
  it('reads a build path as a photograph', () => {
    expect(imageProvenanceOf(withImage(recipe, '/img/food-cards-v2/01-bowl'), [])).toBe('photograph')
  })

  it('reads a generated asset as generated', () => {
    expect(imageProvenanceOf(withImage(recipe, assetRef('asset_1')), [asset()])).toBe('generated')
  })

  it('reads an asset recorded as a photograph as a photograph', () => {
    expect(
      imageProvenanceOf(withImage(recipe, assetRef('asset_1')), [
        asset({ imageSource: { kind: 'photograph' } }),
      ]),
    ).toBe('photograph')
  })

  it('reads a missing image as none', () => {
    expect(imageProvenanceOf(withImage(recipe, ''), [])).toBe('none')
    expect(imageProvenanceOf(withImage(restaurant, undefined), [])).toBe('none')
  })

  it('reads a dangling reference as none rather than as a photograph', () => {
    // The bytes are gone, so there is nothing for the approver to look at.
    // Calling it a photograph would put it in a filter it cannot survive.
    expect(imageProvenanceOf(withImage(recipe, assetRef('gone')), [asset()])).toBe('none')
  })
})

describe('checksFor', () => {
  it('asks about portion integrity for a dish', () => {
    const labels = checksFor(recipe).map((c) => c.label)
    expect(labels).toContain('Portion integrity')
    expect(labels).toContain('Recipe fidelity')
  })

  it('drops portion integrity for a restaurant and asks about subject instead', () => {
    // A restaurant image depicts a space, not a serving — a portion check
    // there is a question with no answer, and a checklist item nobody can
    // act on teaches people to skim the rest.
    const labels = checksFor(restaurant).map((c) => c.label)
    expect(labels).not.toContain('Portion integrity')
    expect(labels).toContain('Subject fidelity')
  })

  it('always asks about alt text', () => {
    for (const item of [recipe, restaurant]) {
      expect(checksFor(item).map((c) => c.label)).toContain('Accessibility')
    }
  })
})

describe('uploaded provenance', () => {
  const uploaded = asset({
    imageSource: {
      kind: 'uploaded',
      filename: 'bowl.jpg',
      rightsConfirmedBy: 'admin',
      rightsConfirmedAt: '2026-09-14T00:00:00.000Z',
    },
  })

  it('reads an uploaded asset as uploaded, not photograph', () => {
    expect(imageProvenanceOf(withImage(recipe, assetRef('asset_1')), [uploaded])).toBe('uploaded')
  })

  it('labels every provenance for display', () => {
    expect(PROVENANCE_LABEL).toEqual({
      generated: 'Generated',
      uploaded: 'Uploaded',
      photograph: 'Photograph',
      none: 'No image',
    })
  })

  it('finds the asset behind an item regardless of kind', () => {
    expect(assetOf(withImage(recipe, assetRef('asset_1')), [uploaded])?.id).toBe('asset_1')
    expect(assetOf(withImage(recipe, '/img/x'), [uploaded])).toBeUndefined()
  })
})

describe('checksFor with a source image', () => {
  const LOGO = 'Logo and identity check'
  it('adds the logo check for an uploaded image', () => {
    const up = asset({
      imageSource: { kind: 'uploaded', filename: 'a.png', rightsConfirmedBy: 'admin', rightsConfirmedAt: 'x' },
    })
    expect(checksFor(recipe, up).map((c) => c.label)).toContain(LOGO)
  })
  it('adds the logo check for a generated image made from references', () => {
    const gen = asset({
      imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1, referenceIds: ['asset_9'] },
    })
    expect(checksFor(recipe, gen).map((c) => c.label)).toContain(LOGO)
  })
  it('does not add it for a plain generated image or no asset', () => {
    expect(checksFor(recipe, asset()).map((c) => c.label)).not.toContain(LOGO)
    expect(checksFor(recipe).map((c) => c.label)).not.toContain(LOGO)
  })
})
