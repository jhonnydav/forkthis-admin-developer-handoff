import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import {
  applySourceCut,
  applyUsageCut,
  byNewest,
  canDeleteAsset,
  usersOf,
  type AssetSourceCut,
  type AssetUsageCut,
} from '@/lib/assetViews'

/**
 * The media library's page-local cuts — ways of working a library, not cuts
 * of the catalogue. They live in the URL (`source`, `usage`, `alt`, `q`,
 * `sort`) so a filtered library is a link.
 *
 * Source and usage go through `applySourceCut` / `applyUsageCut` rather than
 * re-deriving them here: `photograph` includes `path` assets, and a local
 * copy of the predicate is exactly where that would quietly drop.
 */
export type AltCut = 'all' | 'missing'
export type MediaSort = 'newest' | 'oldest' | 'largest'
export type MediaCuts = { source: AssetSourceCut; usage: AssetUsageCut; alt: AltCut; q: string; sort: MediaSort }

const isSource = (v: string | null): v is AssetSourceCut => v === 'generated' || v === 'uploaded' || v === 'photograph'
const isUsage = (v: string | null): v is AssetUsageCut => v === 'used' || v === 'unused'
const isSort = (v: string | null): v is MediaSort => v === 'oldest' || v === 'largest'

/** Invalid values are ignored, as they always were. */
export function cutsFrom(params: URLSearchParams): MediaCuts {
  const source = params.get('source')
  const usage = params.get('usage')
  const sort = params.get('sort')
  return {
    source: isSource(source) ? source : 'all',
    usage: isUsage(usage) ? usage : 'all',
    alt: params.get('alt') === 'missing' ? 'missing' : 'all',
    q: (params.get('q') ?? '').trim(),
    sort: isSort(sort) ? sort : 'newest',
  }
}

export const SOURCE_OPTIONS: { value: AssetSourceCut; label: string }[] = [
  { value: 'all', label: 'Any' },
  { value: 'generated', label: 'Generated' },
  { value: 'uploaded', label: 'Uploaded' },
  { value: 'photograph', label: 'Photograph' },
]
export const USAGE_OPTIONS: { value: AssetUsageCut; label: string }[] = [
  { value: 'all', label: 'Any' },
  { value: 'used', label: 'In use' },
  { value: 'unused', label: 'Unused' },
]
export const SORT_OPTIONS: { value: MediaSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'largest', label: 'Largest' },
]
export const SORT_PHRASE: Record<MediaSort, string> = {
  newest: 'newest first',
  oldest: 'oldest first',
  largest: 'largest first',
}

/** The provenance label key for an asset — `path` is a photograph. */
export const sourceOf = (a: Asset): 'generated' | 'uploaded' | 'photograph' =>
  a.imageSource.kind === 'generated' ? 'generated' : a.imageSource.kind === 'uploaded' ? 'uploaded' : 'photograph'

export const missingAlt = (a: Asset): boolean => a.alt.trim() === ''

function matches(a: Asset, q: string): boolean {
  const needle = q.toLowerCase()
  const hay = [a.alt, ...a.tags, a.imageSource.kind === 'uploaded' ? a.imageSource.filename : '']
  return hay.some((s) => s.toLowerCase().includes(needle))
}

/** Same array back when nothing is cut, and never a row that was not there. */
export function applyMediaCuts(assets: Asset[], items: ContentItem[], cuts: MediaCuts): Asset[] {
  let rows = applyUsageCut(applySourceCut(assets, cuts.source), items, cuts.usage)
  if (cuts.alt === 'missing') rows = rows.filter(missingAlt)
  if (cuts.q !== '') rows = rows.filter((a) => matches(a, cuts.q))
  return rows
}

export type ChipCounts = {
  source: Record<AssetSourceCut, number>
  usage: Record<AssetUsageCut, number>
  missingAlt: number
}

/** Per option: what you would see if you picked it, holding the *other*
 * page-local cuts where they are. */
export function chipCounts(assets: Asset[], items: ContentItem[], cuts: MediaCuts): ChipCounts {
  const count = (patch: Partial<MediaCuts>) => applyMediaCuts(assets, items, { ...cuts, ...patch }).length
  return {
    source: Object.fromEntries(SOURCE_OPTIONS.map((o) => [o.value, count({ source: o.value })])) as ChipCounts['source'],
    usage: Object.fromEntries(USAGE_OPTIONS.map((o) => [o.value, count({ usage: o.value })])) as ChipCounts['usage'],
    missingAlt: count({ alt: 'missing' }),
  }
}

/** A new array, never the store's. Largest ties break newest first. */
export function sortAssets(assets: Asset[], sort: MediaSort): Asset[] {
  const rows = assets.slice()
  if (sort === 'oldest') return rows.sort((a, b) => byNewest(b, a))
  if (sort === 'largest') return rows.sort((a, b) => b.bytes - a.bytes || byNewest(a, b))
  return rows.sort(byNewest)
}

export type LibrarySummary = { images: number; inUse: number; unused: number; missingAlt: number }

/** Over the whole library, not the filtered view — a filter must not change
 * how much cleanup the library needs. */
export function librarySummary(library: Asset[], items: ContentItem[]): LibrarySummary {
  const inUse = library.filter((a) => usersOf(a.id, items).length > 0).length
  return {
    images: library.length,
    inUse,
    unused: library.length - inUse,
    missingAlt: library.filter(missingAlt).length,
  }
}

export const activeLibraryCutCount = (cuts: MediaCuts): number =>
  [cuts.source !== 'all', cuts.usage !== 'all', cuts.alt !== 'all', cuts.q !== ''].filter(Boolean).length

/**
 * Split a selection by the single-delete rule, `canDeleteAsset`. Call it at
 * the moment of deletion with the current items — a verdict cached from when
 * the selection was made is how a since-published image would get deleted.
 */
export function planBulkDelete(selectedIds: string[], items: ContentItem[]): { deletable: string[]; kept: string[] } {
  const deletable: string[] = []
  const kept: string[] = []
  for (const id of selectedIds) (canDeleteAsset(id, items).allowed ? deletable : kept).push(id)
  return { deletable, kept }
}
