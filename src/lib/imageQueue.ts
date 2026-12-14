import type { Asset } from '@/models/asset'
import { parseImageRef } from '@/models/asset'
import type { ContentItem, ContentStatus } from '@/models/content'
import { titleFor } from '@/lib/contentDisplay'

/**
 * Which items still need an image, and how urgently.
 *
 * Generating an image used to start inside the editor, one item at a time,
 * so the only way to learn what lacked a picture was to open everything. This
 * is the list that was missing: derived, never stored, so it cannot disagree
 * with the items it describes.
 *
 * Two gaps count:
 *
 * - **none** — no image, or a reference to an asset that no longer exists.
 * - **simulated** — an image the mock provider drew. It is a flat, watermarked
 *   placeholder ("never publishable artwork"), so an item that carries one
 *   still needs a real picture.
 */
export type ImageGap = 'none' | 'simulated'

export type QueueRow = {
  item: ContentItem
  gap: ImageGap
  /** Restaurants carry an admin-only optional image; recipes and hacks need one. */
  required: boolean
  /** One plain sentence on why this row is where it is. */
  reason: string
  /** Lower sorts first. */
  priority: number
}

const isSimulated = (a: Asset): boolean =>
  a.imageSource.kind === 'generated' && /^mock$|simulated/i.test(a.imageSource.model)

/** `null` when the item has a real image. */
export function imageGapOf(item: ContentItem, assets: Asset[]): ImageGap | null {
  const ref = parseImageRef(item.payload.image)
  if (ref.kind === 'empty') return 'none'
  if (ref.kind === 'path') return null
  const asset = assets.find((a) => a.id === ref.id)
  if (!asset) return 'none'
  return isSimulated(asset) ? 'simulated' : null
}

/** Live content with a gap is the most urgent — the client can see it. */
const STATUS_RANK: Record<ContentStatus, number> = {
  published: 0,
  approved: 1,
  in_review: 2,
  draft: 3,
  unpublished: 4,
}

export function imageQueue(items: ContentItem[], assets: Asset[]): QueueRow[] {
  const rows: QueueRow[] = []
  for (const item of items) {
    const gap = imageGapOf(item, assets)
    if (!gap) continue
    const required = item.kind !== 'restaurant'
    const live = item.status === 'published'
    rows.push({
      item,
      gap,
      required,
      reason: !required
        ? gap === 'none'
          ? 'Optional — shown only in this console'
          : 'Placeholder — optional, shown only in this console'
        : live
          ? gap === 'none'
            ? 'Live with no image'
            : 'Live with a placeholder image'
          : gap === 'none'
            ? 'Needs an image before it can be published'
            : 'Placeholder image — replace before publishing',
      // Required first, then by how close to the client the item is, then
      // alphabetically so the order is stable between renders.
      priority: (required ? 0 : 10) + STATUS_RANK[item.status],
    })
  }
  return rows.sort(
    (a, b) => a.priority - b.priority || titleFor(a.item).localeCompare(titleFor(b.item)),
  )
}

/** The count the read-out and the nav badge show: items that must have an
 * image and do not, leaving out the optional restaurant images. */
export const requiredImageGaps = (rows: QueueRow[]): number =>
  rows.filter((r) => r.required).length
