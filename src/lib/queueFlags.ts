import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { missingFieldEntries } from '@/lib/contentValidation'
import { macroCheck } from '@/lib/nutritionCheck'
import { assetOf, imageProvenanceOf } from '@/lib/imageProvenance'

/** What a reviewer should look at before opening an item — the queue's
 * at-a-glance version of the checks Review Detail spells out in full. Pure,
 * so the card and the backlog summary agree on one answer. */
export type QueueFlag = {
  key: 'missing' | 'macros' | 'logo' | 'sentBack' | 'noImage'
  label: string
  /** `attention`: likely to change the decision. `info`: worth knowing. */
  tone: 'attention' | 'info'
}

/** Order: missing, macros, noImage, logo/generated, sentBack. */
export function queueFlags(item: ContentItem, assets: Asset[], required: string[]): QueueFlag[] {
  const flags: QueueFlag[] = []

  const missingEntries = missingFieldEntries(item, required)
  const missing = missingEntries.length
  if (missing > 0) flags.push({ key: 'missing', label: `${missing} missing to publish`, tone: 'attention' })

  if (item.kind !== 'restaurant') {
    const p = item.payload
    if (macroCheck(p.calories, p.protein, p.carbs, p.fat).tone === 'warn') {
      flags.push({ key: 'macros', label: 'Macros off', tone: 'attention' })
    }
  }

  if (imageProvenanceOf(item, assets) === 'none') {
    // A restaurant's image is optional (admin-only), so its absence is not a
    // problem; and when the image is already counted as missing to publish,
    // a second flag would report one cause twice.
    const counted = missingEntries.some((e) => e.key === 'image')
    if (item.kind !== 'restaurant' && !counted) flags.push({ key: 'noImage', label: 'No image', tone: 'attention' })
  } else {
    // Same rule as `checksFor`'s "Logo and identity check": anything that
    // started from someone else's picture can carry their marks.
    const source = assetOf(item, assets)?.imageSource
    if (source?.kind === 'uploaded' || (source?.kind === 'generated' && (source.referenceIds?.length ?? 0) > 0)) {
      flags.push({ key: 'logo', label: 'Logo check', tone: 'attention' })
    } else if (source?.kind === 'generated') {
      flags.push({ key: 'logo', label: 'Generated image', tone: 'info' })
    }
  }

  if (item.rejectionReason) flags.push({ key: 'sentBack', label: 'Sent back before', tone: 'info' })

  return flags
}

export const needsAttention = (flags: QueueFlag[]): boolean => flags.some((f) => f.tone === 'attention')
