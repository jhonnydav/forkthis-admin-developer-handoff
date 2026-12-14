import type { ContentItem } from '@/models/content'
import type { Asset } from '@/models/asset'
import type { StudioReview } from '@/state/studioReviews'
import { parseImageRef } from '@/models/asset'
import { imageGapOf } from '@/lib/imageQueue'

export const IMAGE_STAGES = {
  missing: { label: 'Needs image', icon: 'media', rank: 0 },
  flagged: { label: 'Flagged', icon: 'alert', rank: 1 },
  review: { label: 'In review', icon: 'pending', rank: 2 },
  approved: { label: 'Approved', icon: 'check', rank: 3 },
} as const
export type ImageStage = keyof typeof IMAGE_STAGES

export function imageProduction(item: ContentItem, assets: Asset[], review?: StudioReview) {
  const gap = imageGapOf(item, assets)
  const ref = parseImageRef(item.payload.image)
  const id = ref.kind === 'asset' ? ref.id : ref.kind === 'path' ? ref.path : undefined
  const signed = Boolean(id && review?.approvedAssetId === id && gap !== 'none')
  const stage: ImageStage = review?.flagged ? 'flagged' : signed ? 'approved' : review?.inReview || !gap ? 'review' : 'missing'
  return { gap, stage, signedOff: signed && !gap && !review?.flagged }
}
