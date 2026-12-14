import type { ContentItem } from '@/models/content'
import type { Asset } from '@/models/asset'
import { parseImageRef } from '@/models/asset'

/**
 * What kind of image an item carries — the question the review gate exists
 * to let someone ask, and could not until now.
 *
 * `photograph` covers both a path into `app-web`'s built images and an asset
 * explicitly recorded as a photograph. From an approver's point of view they
 * are the same thing: a picture of food that someone actually took.
 */
export type ImageProvenance = 'generated' | 'uploaded' | 'photograph' | 'none'

export const PROVENANCE_LABEL: Record<ImageProvenance, string> = {
  generated: 'Generated',
  uploaded: 'Uploaded',
  photograph: 'Photograph',
  none: 'No image',
}

/** Every kind can carry an image now — restaurants gained an optional one
 * with generation (admin-only; see `models/content.ts`). */
export function imageOf(item: ContentItem): string | undefined {
  return item.payload.image
}

export function imageProvenanceOf(item: ContentItem, assets: Asset[]): ImageProvenance {
  const ref = parseImageRef(imageOf(item))
  if (ref.kind === 'empty') return 'none'
  if (ref.kind === 'path') return 'photograph'
  const asset = assets.find((a) => a.id === ref.id)
  // A reference whose asset is gone is not a photograph and not nothing —
  // but for the reviewer's purpose it is "no image they can look at", which
  // is the honest answer and keeps it out of a "photograph" filter it would
  // not survive.
  if (!asset) return 'none'
  if (asset.imageSource.kind === 'generated') return 'generated'
  if (asset.imageSource.kind === 'uploaded') return 'uploaded'
  return 'photograph'
}

export function generatedAssetFor(item: ContentItem, assets: Asset[]): Asset | undefined {
  const ref = parseImageRef(imageOf(item))
  if (ref.kind !== 'asset') return undefined
  const asset = assets.find((a) => a.id === ref.id)
  return asset?.imageSource.kind === 'generated' ? asset : undefined
}

/** Same lookup as `generatedAssetFor`, but for any asset kind — what the
 * review "logo and identity" check needs to know about the source image
 * regardless of whether it was generated, uploaded, or a photograph. */
export function assetOf(item: ContentItem, assets: Asset[]): Asset | undefined {
  const ref = parseImageRef(imageOf(item))
  return ref.kind === 'asset' ? assets.find((a) => a.id === ref.id) : undefined
}

/**
 * The review checks from `AI-IMAGERY.md`, adjusted per subject by
 * `IMAGE-GENERATION-SPEC.md` §7.3.
 *
 * Rendered as a list rather than as tickboxes, deliberately. A checkbox that
 * is not persisted resets the moment the approver navigates, so it looks
 * like a record of what was checked while being nothing of the kind — and a
 * false record is worse than an honest reminder. Persisting it would mean
 * adding review state to `ContentItem`, which is a model change this step
 * has no mandate for.
 */
export function checksFor(
  item: ContentItem,
  asset?: Asset,
): { label: string; detail: string }[] {
  const isDish = item.kind !== 'restaurant'
  // The name guard cannot see inside a picture; this is its human half (§19.5).
  const fromSource =
    asset?.imageSource.kind === 'uploaded' ||
    (asset?.imageSource.kind === 'generated' && (asset.imageSource.referenceIds?.length ?? 0) > 0)
  return [
    isDish
      ? { label: 'Recipe fidelity', detail: 'The dish and its visible components match the record.' }
      : {
          label: 'Subject fidelity',
          detail: 'The image conveys the cuisine category and identifies no real business.',
        },
    ...(isDish
      ? [
          {
            label: 'Portion integrity',
            detail: 'The visible amount is credible for the nutrition values shown above.',
          },
        ]
      : []),
    {
      label: 'House style',
      detail:
        'Angle, upper-left daylight, warm neutral surface, one vessel, restrained composition.',
    },
    {
      label: 'Crop safety',
      detail: 'The subject stays legible at 4:3 and centre-cropped to 1:1 and 16:9.',
    },
    {
      label: 'Artifact check',
      detail:
        'No malformed food, duplicated ingredients, implausible texture, text, logos, or people.',
    },
    ...(fromSource
      ? [
          {
            label: 'Logo and identity check',
            detail:
              'No brand marks, packaging, signage or people carried over from the source image.',
          },
        ]
      : []),
    {
      label: 'Accessibility',
      detail: 'The alt text describes the final image, concisely and meaningfully.',
    },
  ]
}
