import { describe, expect, it } from 'vitest'
import { needsAttention, queueFlags } from '@/lib/queueFlags'
import { initialContentItems } from '@/lib/hydrate'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'

const REQUIRED = ['title', 'description', 'image', 'calories']

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem & { kind: 'recipe' }
const restaurant = initialContentItems().find((i) => i.kind === 'restaurant')! as ContentItem & {
  kind: 'restaurant'
}

const asset = (id: string, imageSource: Asset['imageSource']): Asset => ({
  id,
  state: 'library',
  alt: 'A bowl',
  mime: 'image/png',
  width: 1600,
  height: 1200,
  bytes: 200,
  imageSource,
  tags: ['recipe'],
  createdAt: '2026-09-14T00:00:00.000Z',
  createdBy: 'admin.user',
})

const photo = asset('photo_1', { kind: 'photograph' } as Asset['imageSource'])
const plainGenerated = asset('gen_1', { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1 })
const fromRefs = asset('gen_2', {
  kind: 'generated',
  prompt: 'p',
  template: 'recipe',
  model: 'mock',
  seed: 1,
  referenceIds: ['ref_1'],
})
const uploaded = asset('up_1', {
  kind: 'uploaded',
  filename: 'bowl.png',
  rightsConfirmedBy: 'admin',
  rightsConfirmedAt: '2026-09-14T10:00:00.000Z',
})
const ASSETS = [photo, plainGenerated, fromRefs, uploaded]

/** A complete recipe whose macros agree (4*10 + 4*10 + 9*10 = 170 kcal) and
 * whose image is a photograph — no flags at all unless a test adds one. */
const clean = (over: Partial<ContentItem['payload']> = {}, base: Partial<ContentItem> = {}): ContentItem =>
  ({
    ...recipe,
    ...base,
    rejectionReason: base.rejectionReason,
    payload: {
      ...recipe.payload,
      title: 'Soup',
      description: 'A soup',
      image: assetRef('photo_1'),
      calories: 170,
      protein: 10,
      carbs: 10,
      fat: 10,
      ...over,
    },
  }) as ContentItem

const keys = (item: ContentItem) => queueFlags(item, ASSETS, REQUIRED).map((f) => f.key)

describe('queueFlags', () => {
  it('a complete item with agreeing macros and a photograph has no flags', () => {
    expect(queueFlags(clean(), ASSETS, REQUIRED)).toEqual([])
  })

  it('missing: counts fields still needed to publish', () => {
    const flags = queueFlags(clean({ description: '' }), ASSETS, REQUIRED)
    expect(flags).toContainEqual({ key: 'missing', label: '1 missing to publish', tone: 'attention' })
  })

  it('macros: warns when protein, carbs and fat disagree with calories', () => {
    const flags = queueFlags(clean({ calories: 600 }), ASSETS, REQUIRED)
    expect(flags).toContainEqual({ key: 'macros', label: 'Macros off', tone: 'attention' })
  })

  it('macros: never flagged for a restaurant', () => {
    const r = { ...restaurant, payload: { ...restaurant.payload, image: assetRef('photo_1') } } as ContentItem
    expect(queueFlags(r, ASSETS, []).map((f) => f.key)).not.toContain('macros')
  })

  it('noImage: never flagged for a restaurant — its image is optional', () => {
    const bare = { ...restaurant, status: 'in_review', payload: { ...restaurant.payload, image: undefined } } as ContentItem
    const flags = queueFlags(bare, ASSETS, REQUIRED)
    expect(flags.map((f) => f.key)).not.toContain('noImage')
    expect(needsAttention(flags)).toBe(false)
  })

  it('noImage: not repeated when the missing-to-publish count already includes the image', () => {
    const flags = queueFlags(clean({ image: '' }), ASSETS, REQUIRED)
    expect(flags).toEqual([{ key: 'missing', label: '1 missing to publish', tone: 'attention' }])
  })

  it('logo: an uploaded image asks for the logo check', () => {
    const flags = queueFlags(clean({ image: assetRef('up_1') }), ASSETS, REQUIRED)
    expect(flags).toContainEqual({ key: 'logo', label: 'Logo check', tone: 'attention' })
  })

  it('logo: a generated image made from references asks for the logo check', () => {
    const flags = queueFlags(clean({ image: assetRef('gen_2') }), ASSETS, REQUIRED)
    expect(flags).toContainEqual({ key: 'logo', label: 'Logo check', tone: 'attention' })
  })

  it('logo: a plain generated image is only information', () => {
    const flags = queueFlags(clean({ image: assetRef('gen_1') }), ASSETS, REQUIRED)
    expect(flags).toEqual([{ key: 'logo', label: 'Generated image', tone: 'info' }])
  })

  it('noImage: no image at all is flagged', () => {
    const flags = queueFlags(clean({ image: '' }), ASSETS, [])
    expect(flags).toEqual([{ key: 'noImage', label: 'No image', tone: 'attention' }])
  })

  it('noImage: a reference to a deleted asset reads as no image', () => {
    expect(keys(clean({ image: assetRef('gone') }))).toContain('noImage')
  })

  it('sentBack: an item rejected before is information', () => {
    const flags = queueFlags(clean({}, { rejectionReason: 'Blurry photo' }), ASSETS, REQUIRED)
    expect(flags).toEqual([{ key: 'sentBack', label: 'Sent back before', tone: 'info' }])
  })

  it('orders flags: missing, macros, noImage, logo, sentBack', () => {
    // Image not required here, so `noImage` is its own flag rather than part
    // of the missing count.
    const noImage = clean({ description: '', image: '', calories: 600 }, { rejectionReason: 'x' })
    expect(queueFlags(noImage, ASSETS, ['description']).map((f) => f.key)).toEqual([
      'missing',
      'macros',
      'noImage',
      'sentBack',
    ])
    const logo = clean({ description: '', image: assetRef('up_1'), calories: 600 }, { rejectionReason: 'x' })
    expect(keys(logo)).toEqual(['missing', 'macros', 'logo', 'sentBack'])
  })
})

describe('needsAttention', () => {
  it('is true only when some flag needs attention', () => {
    expect(needsAttention([])).toBe(false)
    expect(needsAttention([{ key: 'sentBack', label: 'Sent back before', tone: 'info' }])).toBe(false)
    expect(
      needsAttention([
        { key: 'logo', label: 'Generated image', tone: 'info' },
        { key: 'noImage', label: 'No image', tone: 'attention' },
      ]),
    ).toBe(true)
  })
})
