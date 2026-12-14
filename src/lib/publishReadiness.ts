import { missingFieldEntries, type MissingField } from '@/lib/contentValidation'
import { imageGapOf } from '@/lib/imageQueue'
import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import type { StudioReview } from '@/state/studioReviews'

/** A flag belongs to one picture: once the item has a different one, it no longer blocks. */
export function flagBlocks(item: ContentItem, review: StudioReview | undefined): boolean {
  if (!review?.flagged) return false
  return !review.flag?.imageRef || review.flag.imageRef === item.payload.image
}

/** The saved estimate no longer matches the ingredients or servings it was made from. */
export function estimateIsStale(item: ContentItem): boolean {
  if (item.kind === 'restaurant') return false
  const saved = item.payload.nutritionEstimate
  if (!saved) return false
  const lines = item.kind === 'recipe'
    ? item.payload.ingredients.filter((line) => line.trim())
    : (item.payload.nutritionInputs?.ingredients ?? saved.ingredients.join('\n')).split(/\r?\n/).filter((line) => line.trim())
  return JSON.stringify(lines) !== JSON.stringify(saved.ingredients) || Number(item.payload.nutritionInputs?.servings ?? saved.servings) !== saved.servings
}

/**
 * The one checklist for approving and publishing, shared by the creator, review,
 * bulk actions and notifications so they cannot disagree.
 */
export function publishBlockers(item: ContentItem, required: string[], reviews: Record<string, StudioReview | undefined>, assets: Asset[]): MissingField[] {
  const missing = missingFieldEntries(item, required)
  const lacks = (key: string) => !missing.some((entry) => entry.key === key)
  if (estimateIsStale(item) && lacks('calories')) missing.push({ key: 'calories', label: 'Recalculate nutrition after changing ingredients or servings' })
  if (item.kind !== 'restaurant' && lacks('image') && imageGapOf(item, assets) !== null && (item.payload.image || required.includes('image'))) {
    missing.push({ key: 'image', label: 'A photo for this dish' })
  }
  if (flagBlocks(item, reviews[item.id]) && lacks('image')) missing.push({ key: 'image', label: 'A replacement for the flagged image' })
  return missing
}
