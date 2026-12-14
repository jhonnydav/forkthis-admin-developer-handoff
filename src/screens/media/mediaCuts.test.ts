import { describe, expect, it } from 'vitest'
import {
  activeLibraryCutCount,
  applyMediaCuts,
  chipCounts,
  cutsFrom,
  librarySummary,
  planBulkDelete,
  sortAssets,
  sourceOf,
} from '@/screens/media/mediaCuts'
import { assetRef, type Asset } from '@/models/asset'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const base = {
  state: 'library' as const,
  mime: 'image/png',
  width: 800,
  height: 600,
  tags: [] as string[],
  createdBy: 'admin',
}
const gen = (id: string, over: Partial<Asset> = {}): Asset => ({
  ...base,
  id,
  alt: `alt ${id}`,
  bytes: 1000,
  createdAt: '2026-09-01T00:00:00.000Z',
  imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1 },
  ...over,
})

const items = initialContentItems()
const using = (item: ContentItem, id: string, status: ContentItem['status']): ContentItem =>
  ({ ...item, status, payload: { ...item.payload, image: assetRef(id) } }) as ContentItem

const library: Asset[] = [
  gen('g1', { alt: 'Chicken bowl', tags: ['lunch'], createdAt: '2026-09-03T00:00:00.000Z', bytes: 500 }),
  gen('u1', {
    alt: '',
    bytes: 9000,
    createdAt: '2026-09-01T00:00:00.000Z',
    imageSource: { kind: 'uploaded', filename: 'Salmon-Plate.JPG', rightsConfirmedBy: 'admin', rightsConfirmedAt: 'x' },
  }),
  gen('p1', { alt: 'Toast', bytes: 9000, createdAt: '2026-09-02T00:00:00.000Z', imageSource: { kind: 'photograph' } }),
  gen('path1', { alt: '  ', bytes: 10, createdAt: '2026-08-01T00:00:00.000Z', imageSource: { kind: 'path' } }),
]
/** g1 used by a draft, p1 used by a published item; u1 and path1 unused. */
const content = [using(items[0], 'g1', 'draft'), using(items[1], 'p1', 'published')]
const ids = (a: Asset[]) => a.map((x) => x.id)
const cuts = (search: string) => cutsFrom(new URLSearchParams(search))

describe('cutsFrom', () => {
  it('defaults everything', () => {
    expect(cuts('')).toEqual({ source: 'all', usage: 'all', alt: 'all', q: '', sort: 'newest' })
  })

  it('reads valid values and trims q', () => {
    expect(cuts('?source=photograph&usage=unused&alt=missing&q=%20bowl%20&sort=largest')).toEqual({
      source: 'photograph',
      usage: 'unused',
      alt: 'missing',
      q: 'bowl',
      sort: 'largest',
    })
  })

  it('ignores invalid values', () => {
    expect(cuts('?source=bogus&usage=all&alt=yes&sort=smallest')).toEqual(cuts(''))
  })

  it('keeps a search for the word "all"', () => {
    expect(cuts('?q=all').q).toBe('all')
  })
})

describe('applyMediaCuts', () => {
  it('source photograph includes path assets', () => {
    expect(ids(applyMediaCuts(library, content, cuts('?source=photograph')))).toEqual(['p1', 'path1'])
    expect(ids(applyMediaCuts(library, content, cuts('?source=uploaded')))).toEqual(['u1'])
  })

  it('usage splits used from unused', () => {
    expect(ids(applyMediaCuts(library, content, cuts('?usage=used')))).toEqual(['g1', 'p1'])
    expect(ids(applyMediaCuts(library, content, cuts('?usage=unused')))).toEqual(['u1', 'path1'])
  })

  it('missing alt treats whitespace as missing', () => {
    expect(ids(applyMediaCuts(library, content, cuts('?alt=missing')))).toEqual(['u1', 'path1'])
  })

  it('search matches alt, tags and uploaded filename, case-insensitively', () => {
    expect(ids(applyMediaCuts(library, content, cuts('?q=BOWL')))).toEqual(['g1'])
    expect(ids(applyMediaCuts(library, content, cuts('?q=lunch')))).toEqual(['g1'])
    expect(ids(applyMediaCuts(library, content, cuts('?q=salmon-plate')))).toEqual(['u1'])
    expect(ids(applyMediaCuts(library, content, cuts('?q=nothing')))).toEqual([])
  })

  it('returns the same array when nothing is cut', () => {
    expect(applyMediaCuts(library, content, cuts(''))).toBe(library)
  })

  it('composes cuts', () => {
    expect(ids(applyMediaCuts(library, content, cuts('?source=photograph&usage=unused')))).toEqual(['path1'])
  })
})

describe('chipCounts', () => {
  it('counts each option holding the other cuts', () => {
    const c = chipCounts(library, content, cuts('?usage=unused'))
    expect(c.source).toEqual({ all: 2, generated: 0, uploaded: 1, photograph: 1 })
    // Its own group is not applied.
    expect(c.usage).toEqual({ all: 4, used: 2, unused: 2 })
    expect(c.missingAlt).toBe(2)
  })

  it('ignores its own alt cut when counting missing alt', () => {
    expect(chipCounts(library, content, cuts('?alt=missing&source=generated')).missingAlt).toBe(0)
  })
})

describe('sortAssets', () => {
  it('newest, oldest and largest (tie newest)', () => {
    expect(ids(sortAssets(library, 'newest'))).toEqual(['g1', 'p1', 'u1', 'path1'])
    expect(ids(sortAssets(library, 'oldest'))).toEqual(['path1', 'u1', 'p1', 'g1'])
    expect(ids(sortAssets(library, 'largest'))).toEqual(['p1', 'u1', 'g1', 'path1'])
  })

  it('never mutates its input', () => {
    const copy = [...library]
    sortAssets(library, 'oldest')
    expect(library).toEqual(copy)
  })
})

describe('librarySummary', () => {
  it('counts the whole library', () => {
    expect(librarySummary(library, content)).toEqual({ images: 4, inUse: 2, unused: 2, missingAlt: 2 })
  })
})

describe('planBulkDelete', () => {
  it('keeps anything in use, by a draft or by live content', () => {
    expect(planBulkDelete(['g1', 'u1', 'p1', 'path1'], content)).toEqual({
      deletable: ['u1', 'path1'],
      kept: ['g1', 'p1'],
    })
  })

  it('an asset that became published-in-use since selection is kept', () => {
    const later = [using(items[2], 'u1', 'published')]
    expect(planBulkDelete(['u1'], later)).toEqual({ deletable: [], kept: ['u1'] })
  })
})

describe('helpers', () => {
  it('sourceOf maps path to photograph', () => {
    expect(library.map(sourceOf)).toEqual(['generated', 'uploaded', 'photograph', 'photograph'])
  })

  it('activeLibraryCutCount ignores sort', () => {
    expect(activeLibraryCutCount(cuts('?sort=oldest'))).toBe(0)
    expect(activeLibraryCutCount(cuts('?source=uploaded&alt=missing&q=x'))).toBe(3)
  })
})
