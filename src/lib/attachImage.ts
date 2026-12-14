import { KIND_ROUTE } from '@/lib/contentDisplay'
import type { ContentItem } from '@/models/content'
import { dispatchContent, getContentItems } from '@/state/contentStore'
import { markStudioReview } from '@/state/studioReviews'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>

/**
 * Put an image on a draft dish and send it for image review.
 *
 * Only drafts can change. A dish that has moved on keeps its image until
 * someone reopens it in the editor, so a stale tab cannot overwrite content
 * that is already in review or live. Throws a message fit to show the user.
 */
export function attachImageToDraft(dishId: string, ref: string, expectedUpdatedAt?: string): string {
  const latest = getContentItems().find((item): item is Dish => item.kind !== 'restaurant' && item.id === dishId)
  if (!latest) throw new Error('This dish is no longer available.')
  if (latest.status !== 'draft') throw new Error('This item is no longer a draft. Open the content editor to manage it.')
  if (expectedUpdatedAt && latest.updatedAt !== expectedUpdatedAt) throw new Error('This dish changed since you picked the photo. Select the photo again to confirm.')
  dispatchContent({ type: 'save', item: { ...latest, updatedAt: new Date().toISOString(), payload: { ...latest.payload, image: ref } } as Dish })
  markStudioReview(latest.id, { approvedAssetId: undefined, inReview: true })
  return 'Image added to this dish. It still needs review.'
}

export const editorPathFor = (dish: Dish): string => `/create/${KIND_ROUTE[dish.kind]}/${encodeURIComponent(dish.id)}`
