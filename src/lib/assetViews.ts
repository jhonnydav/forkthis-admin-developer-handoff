import type { Asset } from '@/models/asset'
import { parseImageRef } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import type { GlobalFilters } from '@/lib/metrics/filter'

/**
 * The media library's own view layer, alongside `metrics/filter.ts`'s
 * `filterContent`.
 *
 * A separate function rather than a reused one: the filter *state* is
 * shared, but `filterContent` narrows `ContentItem[]` and this screen holds
 * `Asset[]`. Shape-casting assets through it would be the kind of near-miss
 * that silently drops a cut and looks like it worked.
 */

export type AssetSourceCut = 'all' | 'generated' | 'uploaded' | 'photograph'
export type AssetUsageCut = 'all' | 'used' | 'unused'

/** Mirrors `filterContent`'s contract: the same array back when nothing is
 * cut, and never a row that was not already there. */
export function filterAssets(assets: Asset[], f: GlobalFilters): Asset[] {
  // Status is excluded on this screen — an asset has no lifecycle status —
  // so it is deliberately not read here either.
  const cuts = [f.kind, f.author, f.category].filter(Boolean)
  if (cuts.length === 0) return assets
  return assets.filter(
    (a) =>
      (f.kind === null || a.tags.includes(f.kind)) &&
      (f.author === null || a.createdBy === f.author) &&
      (f.category === null || a.tags.includes(f.category)),
  )
}

/**
 * Which content items point at this asset.
 *
 * Computed, never stored. A denormalised count goes stale the first time
 * someone changes an image, and a stale count is exactly what makes a
 * "safe" deletion unsafe.
 */
export function usersOf(assetId: string, items: ContentItem[]): ContentItem[] {
  return items.filter((item) => {
    const ref = parseImageRef(item.payload.image)
    return ref.kind === 'asset' && ref.id === assetId
  })
}

export type DeleteVerdict =
  | { allowed: true }
  | { allowed: false; reason: 'in-use'; users: ContentItem[] }
  | { allowed: false; reason: 'published'; users: ContentItem[] }

/**
 * The same rule the 2026-09-05 audit established for content: a destructive
 * action must know what depends on it.
 *
 * An asset used by a **published** item is refused outright rather than
 * merely confirmed — deleting it would blank an image in the live catalogue
 * without going near the review gate, which is the end-run around approval
 * that editor-delete turned out to be. Unpublish first.
 */
export function canDeleteAsset(assetId: string, items: ContentItem[]): DeleteVerdict {
  const users = usersOf(assetId, items)
  if (users.length === 0) return { allowed: true }
  const live = users.filter((i) => i.status === 'published')
  if (live.length > 0) return { allowed: false, reason: 'published', users: live }
  return { allowed: false, reason: 'in-use', users }
}

export function applyUsageCut(
  assets: Asset[],
  items: ContentItem[],
  cut: AssetUsageCut,
): Asset[] {
  if (cut === 'all') return assets
  return assets.filter((a) => {
    const used = usersOf(a.id, items).length > 0
    return cut === 'used' ? used : !used
  })
}

export function applySourceCut(assets: Asset[], cut: AssetSourceCut): Asset[] {
  if (cut === 'all') return assets
  return assets.filter((a) => {
    const kind = a.imageSource.kind
    if (cut === 'photograph') return kind === 'photograph' || kind === 'path'
    return kind === cut
  })
}

/** Newest first — a library is worked from what you just made. */
export const byNewest = (a: Asset, b: Asset): number => b.createdAt.localeCompare(a.createdAt)
