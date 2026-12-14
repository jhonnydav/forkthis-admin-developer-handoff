import { NavLink } from 'react-router-dom'
import clsx from 'clsx'
import { useMemo } from 'react'
import { useContentItems } from '@/state/contentStore'
import { useAssets } from '@/state/assetStore'
import { imageQueue, requiredImageGaps } from '@/lib/imageQueue'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'

/**
 * The four rooms of the Studio: make images, the ones that still need one,
 * the library of everything kept, and the rules every image follows. Real
 * links, so each is addressable — and the library and the queue keep the
 * `/media` URLs they already had.
 */
export function StudioTabs() {
  const items = useContentItems()
  const assets = useAssets()
  const gaps = useMemo(() => requiredImageGaps(imageQueue(items, assets)), [items, assets])

  const tab = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'flex min-h-11 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus',
      isActive
        ? 'bg-selected text-on-selected'
        : 'text-text-secondary hover:bg-background-warm hover:text-text-primary',
    )

  return (
    <nav aria-label="Studio" className="mb-6 flex flex-wrap gap-1 rounded-2xl bg-surface-card p-1.5 shadow-raised">
      <NavLink to="/studio" end className={tab}>
        <HugeiconsIcon icon={AppIcons.generate} size={17} strokeWidth={1.8} aria-hidden />
        Catalogue
      </NavLink>
      <NavLink to="/media/queue" className={tab}>
        <HugeiconsIcon icon={AppIcons.camera} size={17} strokeWidth={1.8} aria-hidden />
        Needs an image
        {gaps > 0 && (
          <span className="rounded-full bg-status-review-fill px-1.5 text-[11px] font-bold tabular-nums text-status-review-text">
            {gaps}
          </span>
        )}
      </NavLink>
      <NavLink to="/media" end className={tab}>
        <HugeiconsIcon icon={AppIcons.media} size={17} strokeWidth={1.8} aria-hidden />
        Library
      </NavLink>
      <NavLink to="/studio/style" className={tab}>
        <HugeiconsIcon icon={AppIcons.view} size={17} strokeWidth={1.8} aria-hidden />
        Style
      </NavLink>
    </nav>
  )
}
