import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Field"
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppImage } from '@/components/AppImage'
import { Badge } from '@/components/ui'
import { assetRef, type Asset } from '@/models/asset'
import { PROVENANCE_LABEL } from '@/lib/imageProvenance'
import { AppIcons } from '@/theme/icons'
import { missingAlt, sourceOf } from '@/screens/media/mediaCuts'

/** What a tile is called, by screen readers and in "Select …". */
export const nameOf = (a: Asset): string => a.alt.trim() || 'Image with no alt text'

/**
 * One image. The tile is a single button — open the inspector, or in select
 * mode toggle the selection (announced through `aria-pressed`) — and it is
 * the only tab stop per image. The select-mode checkbox sits beside it
 * (never inside a button), visually on top, for pointer users; it is out of
 * the tab order so keyboard and screen-reader users meet one control, not
 * two that do the same thing.
 */
export function MediaTile({
  asset,
  usedBy,
  open,
  selectMode,
  checked,
  onOpen,
  onToggle,
}: {
  asset: Asset
  usedBy: number
  /** This image is in the inspector. */
  open: boolean
  selectMode: boolean
  checked: boolean
  onOpen: () => void
  onToggle: () => void
}) {
  const name = nameOf(asset)
  const source = PROVENANCE_LABEL[sourceOf(asset)]
  return (
    <li className="relative">
      <Button variant="plain"
        type="button"
        data-asset-id={asset.id}
        aria-label={`${name} (${source})`}
        aria-pressed={selectMode ? checked : undefined}
        onClick={selectMode ? onToggle : onOpen}
        className={clsx(
          'block w-full overflow-hidden rounded-xl bg-surface-card p-1.5 text-left shadow-raised outline-none transition-colors',
          'focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
          (open || checked) && 'ring-2 ring-indicator',
        )}
      >
        <AppImage src={assetRef(asset.id)} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
        <span className="flex flex-wrap items-center gap-1.5 px-1 pb-0.5 pt-2">
          <Badge variant="source">{source}</Badge>
          <span className="text-[11px] text-text-tertiary">{usedBy > 0 ? `Used by ${usedBy}` : 'Unused'}</span>
          {missingAlt(asset) && (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-status-review-dot/40 bg-status-review-fill px-2 text-[11px] font-semibold text-status-review-text">
              <HugeiconsIcon icon={AppIcons.alert} size={12} strokeWidth={1.8} aria-hidden />
              No alt text
            </span>
          )}
        </span>
      </Button>
      {selectMode && (
        <Input unstyled
          type="checkbox"
          tabIndex={-1}
          checked={checked}
          onChange={onToggle}
          aria-label={`Select ${name}`}
          className="absolute left-3.5 top-3.5 z-10 size-4 accent-control-on"
        />
      )}
    </li>
  )
}
