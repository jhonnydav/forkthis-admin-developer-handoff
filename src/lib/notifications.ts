import { KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import { flagBlocks, publishBlockers } from '@/lib/publishReadiness'
import type { Asset } from '@/models/asset'
import type { ContentItem, Role } from '@/models/content'
import type { GenerationJob } from '@/models/generation'
import type { ImportJob } from '@/models/ingestion'
import type { StudioReview } from '@/state/studioReviews'

export type Notification = {
  id: string
  tone: 'attention' | 'info' | 'error'
  title: string
  detail: string
  at: string
  to: string
  cta: string
  /** Set when the item can be published straight from the list. */
  publishId?: string
}

export type NotificationSources = {
  items: ContentItem[]
  generations: GenerationJob[]
  imports: ImportJob[]
  reviews: Record<string, StudioReview | undefined>
  assets: Asset[]
  required: string[]
  role: Role
}

const KIND_NAME = { recipe: 'Recipe', hack: 'Fast hack', restaurant: 'Restaurant' } as const
const editorPath = (item: ContentItem) => `/content/${KIND_ROUTE[item.kind]}/${encodeURIComponent(item.id)}`
const nameOf = (item: ContentItem) => titleFor(item).trim() || 'Untitled draft'

/**
 * Everything waiting on a person, read from the stores as they are now.
 *
 * Deliberately not an event log: a notification exists only while its work
 * does, so approving, publishing or fixing something removes it and the list
 * can never point at a finished job. The id carries the timestamp, so the
 * same item sent round again arrives unread.
 */
export function buildNotifications({ items, generations, imports, reviews, assets, required, role }: NotificationSources): Notification[] {
  const list: Notification[] = []
  const byId = new Map(items.map((item) => [item.id, item]))

  for (const item of items) {
    const kind = KIND_NAME[item.kind]
    const stamp = item.updatedAt
    if (item.status === 'in_review') {
      list.push({
        id: `review:${item.id}:${stamp}`, tone: 'attention', at: item.submittedAt ?? stamp,
        title: `${nameOf(item)} is waiting for review`,
        detail: role === 'admin' ? `${kind} · approve it or send it back` : `${kind} · waiting for an admin`,
        to: `/review/${encodeURIComponent(item.id)}`, cta: role === 'admin' ? 'Review' : 'View',
      })
    } else if (item.status === 'draft' && item.rejectionReason) {
      list.push({
        id: `returned:${item.id}:${stamp}`, tone: 'attention', at: stamp,
        title: `${nameOf(item)} was sent back`,
        detail: item.rejectionReason,
        to: editorPath(item), cta: 'Fix draft',
      })
    } else if (item.status === 'approved' && role === 'admin') {
      const ready = publishBlockers(item, required, reviews, assets).length === 0
      list.push({
        id: `approved:${item.id}:${stamp}`, tone: 'info', at: stamp,
        title: `${nameOf(item)} is approved, not published`,
        detail: ready ? `${kind} · ready to publish` : `${kind} · something is still missing`,
        to: editorPath(item), cta: 'Open', publishId: ready ? item.id : undefined,
      })
    }
  }

  for (const [dishId, review] of Object.entries(reviews)) {
    const item = byId.get(dishId)
    if (!item || !review || !flagBlocks(item, review)) continue
    const at = review.flag?.createdAt ?? item.updatedAt
    list.push({
      id: `flag:${dishId}:${at}`, tone: 'error', at,
      title: `Image flagged on ${nameOf(item)}`,
      detail: review.flag?.notes?.trim() || 'It needs a replacement image.',
      to: `/studio/advanced/${encodeURIComponent(dishId)}`, cta: 'Fix image',
    })
  }

  for (const job of generations) {
    if (job.status !== 'ready' && job.status !== 'failed') continue
    const item = job.itemId ? byId.get(job.itemId) : undefined
    const subject = item ? nameOf(item) : 'your idea'
    const failed = job.status === 'failed'
    list.push({
      id: `generation:${job.id}:${job.status}`, tone: failed ? 'error' : 'info', at: job.updatedAt,
      title: failed ? `Image generation failed for ${subject}` : `Images are ready for ${subject}`,
      detail: failed ? job.failureReason ?? 'Generation failed.' : `${job.variantIds.length} options to choose from`,
      to: item ? `/images/generate?item=${encodeURIComponent(item.id)}` : '/images/generate',
      cta: failed ? 'Try again' : 'Choose image',
    })
  }

  for (const job of imports) {
    if (job.status !== 'extracted' && job.status !== 'failed') continue
    const failed = job.status === 'failed'
    list.push({
      id: `import:${job.id}:${job.status}`, tone: failed ? 'error' : 'info', at: job.updatedAt,
      title: failed ? `Could not read ${job.fileName}` : `${job.fileName} is ready to check`,
      detail: failed ? job.failureReason ?? 'The import failed.' : 'Review what was found before adding it.',
      to: '/content/import', cta: failed ? 'Try again' : 'Check import',
    })
  }

  return list.sort((a, b) => b.at.localeCompare(a.at))
}
