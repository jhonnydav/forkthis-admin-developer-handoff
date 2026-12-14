import { describe, expect, it } from 'vitest'
import {
  applySourceCut,
  applyUsageCut,
  canDeleteAsset,
  filterAssets,
  usersOf,
} from '@/lib/assetViews'
import { EMPTY_FILTERS } from '@/lib/metrics/filter'
import { assetRef, type Asset } from '@/models/asset'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const asset = (over: Partial<Asset> = {}): Asset => ({
  id: 'asset_1',
  state: 'library',
  alt: 'a bowl',
  mime: 'image/svg+xml',
  width: 1024,
  height: 768,
  bytes: 900,
  imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1 },
  tags: ['recipe', 'lunch'],
  createdAt: '2026-09-08T00:00:00.000Z',
  createdBy: 'admin.user',
  ...over,
})

const items = initialContentItems()
const withImage = (item: ContentItem, image: string): ContentItem =>
  ({ ...item, payload: { ...item.payload, image } }) as ContentItem

describe('filterAssets', () => {
  const all = [asset(), asset({ id: 'asset_2', tags: ['hack'], createdBy: 'editor.user' })]

  it('returns the same array when nothing is cut', () => {
    expect(filterAssets(all, EMPTY_FILTERS)).toBe(all)
  })

  it('cuts by kind, author and category, and composes them', () => {
    expect(filterAssets(all, { ...EMPTY_FILTERS, kind: 'recipe' }).map((a) => a.id)).toEqual([
      'asset_1',
    ])
    expect(filterAssets(all, { ...EMPTY_FILTERS, author: 'editor.user' }).map((a) => a.id)).toEqual([
      'asset_2',
    ])
    expect(
      filterAssets(all, { ...EMPTY_FILTERS, kind: 'recipe', category: 'lunch' }),
    ).toHaveLength(1)
    expect(filterAssets(all, { ...EMPTY_FILTERS, kind: 'recipe', category: 'dinner' })).toHaveLength(
      0,
    )
  })

  it('ignores status, which this screen does not offer', () => {
    // An asset has no lifecycle status. Reading the shared filter here would
    // empty the page for a cut set on another screen.
    expect(filterAssets(all, { ...EMPTY_FILTERS, status: 'published' })).toBe(all)
  })

  it('never invents rows', () => {
    expect(filterAssets(all, { ...EMPTY_FILTERS, author: 'nobody' })).toHaveLength(0)
  })
})

describe('usersOf', () => {
  it('finds every item pointing at the asset', () => {
    const used = [
      withImage(items[0], assetRef('asset_1')),
      withImage(items[1], assetRef('asset_1')),
      withImage(items[2], '/img/food-cards-v2/01-bowl'),
    ]
    expect(usersOf('asset_1', used)).toHaveLength(2)
  })

  it('does not match a path that merely contains the id', () => {
    expect(usersOf('asset_1', [withImage(items[0], '/img/asset_1')])).toHaveLength(0)
  })
})

describe('canDeleteAsset', () => {
  it('allows deleting an asset nothing references', () => {
    expect(canDeleteAsset('asset_1', items).allowed).toBe(true)
  })

  it('refuses while a draft still uses it, and says which', () => {
    const draft = { ...withImage(items[0], assetRef('asset_1')), status: 'draft' as const }
    const verdict = canDeleteAsset('asset_1', [draft])
    expect(verdict.allowed).toBe(false)
    if (verdict.allowed) return
    expect(verdict.reason).toBe('in-use')
    expect(verdict.users).toHaveLength(1)
  })

  it('refuses outright when a published item uses it', () => {
    // Deleting it would blank an image in the live catalogue without going
    // near the review gate — the same end-run around approval that
    // editor-delete turned out to be. Unpublish first.
    const live = { ...withImage(items[0], assetRef('asset_1')), status: 'published' as const }
    const draft = { ...withImage(items[1], assetRef('asset_1')), status: 'draft' as const }
    const verdict = canDeleteAsset('asset_1', [live, draft])
    expect(verdict.allowed).toBe(false)
    if (verdict.allowed) return
    expect(verdict.reason).toBe('published')
    // Only the live users are named — they are the blocking ones.
    expect(verdict.users).toHaveLength(1)
  })
})

describe('usage and source cuts', () => {
  const all = [asset(), asset({ id: 'asset_2', imageSource: { kind: 'photograph' } })]

  it('splits used from unused without overlap', () => {
    const used = [withImage(items[0], assetRef('asset_1'))]
    expect(applyUsageCut(all, used, 'used').map((a) => a.id)).toEqual(['asset_1'])
    expect(applyUsageCut(all, used, 'unused').map((a) => a.id)).toEqual(['asset_2'])
    expect(applyUsageCut(all, used, 'all')).toBe(all)
  })

  it('splits generated from everything else', () => {
    expect(applySourceCut(all, 'generated').map((a) => a.id)).toEqual(['asset_1'])
    expect(applySourceCut(all, 'photograph').map((a) => a.id)).toEqual(['asset_2'])
  })
})

describe('applySourceCut with uploads', () => {
  const base = { state: 'library' as const, alt: '', mime: 'image/png', width: 1, height: 1, bytes: 1, tags: [], createdAt: 'x', createdBy: 'a' }
  const gen = { ...base, id: 'g', imageSource: { kind: 'generated' as const, prompt: '', template: 'recipe' as const, model: 'mock', seed: 1 } }
  const up = { ...base, id: 'u', imageSource: { kind: 'uploaded' as const, filename: 'f', rightsConfirmedBy: 'a', rightsConfirmedAt: 'x' } }
  const photo = { ...base, id: 'p', imageSource: { kind: 'photograph' as const } }
  const all = [gen, up, photo]
  it.each([
    ['all', ['g', 'u', 'p']],
    ['generated', ['g']],
    ['uploaded', ['u']],
    ['photograph', ['p']],
  ] as const)('%s', (cut, ids) => {
    expect(applySourceCut(all, cut).map((a) => a.id)).toEqual(ids)
  })
})
