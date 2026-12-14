import { useConcepts } from '@/lib/concepts'
import { ModalSurface, Input, Segmented } from '@/components/ui'
import { Button } from "@/components/ui/Button"
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { useAssets } from '@/state/assetStore'
import { useContentItems } from '@/state/contentStore'
import { AppImage } from '@/components/AppImage'

import { assetRef, type Asset } from '@/models/asset'
import { byNewest, usersOf } from '@/lib/assetViews'
import { KIND_LABEL, titleFor } from '@/lib/contentDisplay'
import type { ContentKind } from '@/models/content'

const CONTENT_KINDS = Object.keys(KIND_LABEL) as ContentKind[]

/** "Same kind" keeps images made for this kind, and images made for no kind
 * at all — an upload from the media page carries no kind tag, and hiding it
 * by default would make it look lost. */
const matchesKind = (asset: Asset, kind: ContentKind): boolean =>
  asset.tags.includes(kind) || CONTENT_KINDS.every((k) => !asset.tags.includes(k))

/**
 * Reuse an image already in the library.
 *
 * This is what makes the library more than an archive: a restaurant shot
 * generated once serves every hack for that restaurant, and generating a
 * near-identical image a second time is both waste and drift — two pictures
 * of the same subject that do not match.
 *
 * Defaults to the same kind as the item being edited, since that is nearly
 * always what you want, but does not *restrict* to it — a restaurant
 * interior is a legitimate choice for a hack from that restaurant, and a
 * picker that hides it would send you back to generating one.
 */
export function AssetPicker({
  kind,
  mode = 'use',
  excludeSimulated = false,
  onPick,
  onPickAsset,
  onClose,
}: {
  kind: ContentKind
  /** `use` puts the picked image on the item (the editor); `reference` hands
   * the asset to the studio's reference tray, above the studio itself. */
  mode?: 'use' | 'reference'
  excludeSimulated?: boolean
  /** Required in `use` mode. */
  onPick?: (ref: string) => void
  /** Required in `reference` mode. */
  onPickAsset?: (asset: Asset) => void
  onClose: () => void
}) {
  const isReference = mode === 'reference'
  const heading = isReference ? 'Choose a reference' : 'Choose from library'
  const assets = useAssets()
  const items = useContentItems()
  const [sameKindOnly, setSameKindOnly] = useState(true)
  const [query, setQuery] = useState('')

  const concepts = useConcepts()
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return assets
      .filter((a) => a.state === 'library' && !concepts.some(concept => concept.assetId === a.id))
      .filter((a) => !excludeSimulated || a.imageSource.kind !== 'generated' || a.imageSource.model !== 'mock')
      .filter((a) => !sameKindOnly || matchesKind(a, kind))
      .filter((a) => q === '' || a.alt.toLowerCase().includes(q) || a.tags.some((t) => t.toLowerCase().includes(q)))
      .slice()
      .sort(byNewest)
  }, [assets, concepts, sameKindOnly, kind, query, excludeSimulated])

  return (
    <div
      className={clsx(
        'fixed inset-0 flex items-end justify-center sm:items-center',
        isReference ? 'z-[70]' : 'z-50',
      )}
    >
      <Button variant="plain"
        type="button"
        aria-label="Close image library"
        onClick={onClose}
        className="absolute inset-0 bg-text-primary/40"
      />
      <ModalSurface
        role="dialog"
        aria-label={heading}
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-y-auto rounded-t-2xl border border-border-default bg-surface-card p-5 shadow-raised sm:rounded-2xl"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-[17px] font-extrabold text-brand-navy">{heading}</h2>
          <Button variant="plain"
            type="button"
            onClick={onClose}
            className="text-[13px] font-semibold text-primary underline"
          >
            Cancel
          </Button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search alt text and tags…"
            className="w-auto"
          />
          <Segmented
            size="sm"
            label={`Filter to images made for ${kind}s`}
            value={sameKindOnly ? 'same' : 'all'}
            onChange={(v) => setSameKindOnly(v === 'same')}
            options={[
              { value: 'all', label: 'All images' },
              { value: 'same', label: `Only ${kind}s` },
            ]}
          />
        </div>

        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-default p-6 text-center text-[13px] text-text-secondary">
            Nothing in the library matches. Generate an image, or widen the filter.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {rows.map((asset) => (
              <PickTile
                key={asset.id}
                asset={asset}
                usedBy={isReference ? null : usersOf(asset.id, items).map(titleFor)}
                onPick={() => {
                  if (isReference) onPickAsset?.(asset)
                  else if (onPick) onPick(assetRef(asset.id))
                  else throw new Error('AssetPicker in use mode needs onPick')
                  onClose()
                }}
              />
            ))}
          </div>
        )}
      </ModalSurface>
    </div>
  )
}

function PickTile({
  asset,
  usedBy,
  onPick,
}: {
  asset: Asset
  /** `null` hides the line — a reference is not a use of the image. */
  usedBy: string[] | null
  onPick: () => void
}) {
  return (
    <Button variant="plain"
      type="button"
      onClick={onPick}
      className={clsx(
        'overflow-hidden rounded-xl border border-border-divider text-left outline-none transition-colors',
        'hover:border-text-tertiary focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
      )}
    >
      <AppImage src={assetRef(asset.id)} alt={asset.alt} className="aspect-[4/3] w-full object-cover" />
      <span className="block px-2.5 py-1.5">
        <span className="block truncate text-[12px] font-medium text-text-primary">
          {asset.alt || 'No alt text'}
        </span>
        {/* Reuse is the point, so an image already in use is not hidden —
            but it is labelled, because the same picture on two items is a
            choice and not an accident. */}
        {usedBy && (
          <span className="block truncate text-[11px] text-text-secondary">
            {usedBy.length === 0 ? 'Unused' : `Also used by ${usedBy.join(', ')}`}
          </span>
        )}
      </span>
    </Button>
  )
}
