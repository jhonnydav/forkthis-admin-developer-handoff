/**
 * A generated or referenced image, as the console knows it.
 *
 * Metadata only — the bytes live in IndexedDB (`lib/assetBytes.ts`), because
 * localStorage is ~5MB and every store here wraps its writes in try/catch to
 * survive storage being unavailable. A handful of generated images in
 * localStorage would exhaust the quota and fail *silently*, which is the
 * failure class the 2026-09-05 audit was cleaning up.
 */

export type AssetId = string

/**
 * One template per subject type. Recorded on the asset so a later template
 * revision cannot be mistaken for the one that was actually reviewed.
 */
export type TemplateId = 'recipe' | 'hack' | 'restaurant'

/**
 * Mirrors the `image_source` column in ENGINEERING-PLAN's schema, including
 * its stated purpose: when the disclosure policy (PRD Q-18) is answered, it
 * can be applied by reading this field, with no migration.
 */
export type ImageSource =
  | {
      kind: 'generated'
      prompt: string
      template: TemplateId
      model: string
      seed: number
      /** Assets whose subject and arrangement this image was asked to match
       * (IMAGE-GENERATION-SPEC §19.4). The audit trail; may dangle if a
       * reference was later deleted — rendered "Reference deleted". */
      referenceIds?: AssetId[]
    }
  | {
      /** A file someone uploaded (FR-42). Its own kind, not `photograph`:
       * it carries a rights attestation and an origin a reviewer needs, and
       * the Q-18 disclosure policy reads this field. */
      kind: 'uploaded'
      filename: string
      rightsConfirmedBy: string
      rightsConfirmedAt: string
    }
  | { kind: 'photograph' }
  | { kind: 'path' }

/**
 * `provisional` until adopted. Four variants are generated and one is taken;
 * the rest never reach the library and are collected once their job is gone.
 * Without this the library fills with everything the editor rejected.
 */
export type AssetState = 'provisional' | 'library'

export type Asset = {
  id: AssetId
  state: AssetState
  /** Required before adoption — the one thing the model cannot supply. */
  alt: string
  mime: string
  width: number
  height: number
  bytes: number
  /** Only set by the real Studio perimeter check. */
  whiteEdgeVerified?: boolean
  imageSource: ImageSource
  /** kind, category, restaurant — the media library's filter surface. */
  tags: string[]
  createdAt: string
  createdBy: string
}

/** The reference scheme stored in `payload.image`. */
export const ASSET_REF_PREFIX = 'asset:'

export const assetRef = (id: AssetId): string => `${ASSET_REF_PREFIX}${id}`

/**
 * The **only** place allowed to parse an image reference.
 *
 * `payload.image` stays a plain `string` so the payload shape still matches
 * `app-web` — the parity surface the client signed off on. A prefixed string
 * is a stringly-typed union and that is a real cost; it is paid down by
 * confining the parse to one function rather than by widening the type
 * across `seed.ts`, `hydrate.ts`, validation, the editor and every fixture.
 */
export function parseImageRef(
  value: string | undefined,
): { kind: 'asset'; id: AssetId } | { kind: 'path'; path: string } | { kind: 'empty' } {
  if (!value) return { kind: 'empty' }
  if (value.startsWith(ASSET_REF_PREFIX)) {
    const id = value.slice(ASSET_REF_PREFIX.length)
    // A prefix with nothing after it is not an asset reference; treating it
    // as one produces a lookup that can never succeed and an image that is
    // blank for a reason nobody can see.
    return id ? { kind: 'asset', id } : { kind: 'empty' }
  }
  return { kind: 'path', path: value }
}

export const isGenerated = (a: Asset): boolean => a.imageSource.kind === 'generated'
