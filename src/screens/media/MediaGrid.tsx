import { Input } from "@/components/ui/Field"
import type { KeyboardEvent, RefObject } from 'react'
import clsx from 'clsx'
import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { usersOf } from '@/lib/assetViews'
import { MediaTile } from '@/screens/media/MediaTile'

const TYPING = /^(INPUT|SELECT|TEXTAREA)$/
const NEXT = new Set(['ArrowRight', 'ArrowDown', 'j'])
const PREV = new Set(['ArrowLeft', 'ArrowUp', 'k'])

/**
 * The image grid, plus "Select all visible" in select mode.
 *
 * Keyboard (on the grid, never global): arrows and j/k move focus to the
 * previous/next tile, Enter activates the focused tile (native button), x
 * toggles its selection in select mode.
 */
export function MediaGrid({
  rows,
  items,
  openId,
  compact,
  selectMode,
  selected,
  gridRef,
  onOpen,
  onToggle,
  onToggleAll,
}: {
  rows: Asset[]
  items: ContentItem[]
  openId: string | null
  /** The inspector panel takes 440px from lg, so the grid drops columns. */
  compact: boolean
  selectMode: boolean
  selected: Set<string>
  gridRef: RefObject<HTMLUListElement | null>
  onOpen: (id: string) => void
  onToggle: (id: string) => void
  onToggleAll: () => void
}) {
  const visibleSelected = rows.filter((a) => selected.has(a.id)).length
  const mixed = visibleSelected > 0 && visibleSelected < rows.length

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const target = e.target as HTMLElement
    const isCheckbox = target instanceof HTMLInputElement && target.type === 'checkbox'
    if (TYPING.test(target.tagName) && !isCheckbox) return
    const tiles = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-asset-id]')]
    const current = tiles.findIndex((t) => t.closest('li')?.contains(target))
    if (NEXT.has(e.key)) {
      e.preventDefault()
      tiles[current < 0 ? 0 : Math.min(current + 1, tiles.length - 1)]?.focus()
    } else if (PREV.has(e.key)) {
      e.preventDefault()
      tiles[Math.max(current - 1, 0)]?.focus()
    } else if (e.key === 'x' && selectMode && current >= 0) {
      e.preventDefault()
      const id = tiles[current].dataset.assetId
      if (id) onToggle(id)
    }
  }

  return (
    <div>
      {selectMode && (
        <label className="mb-2 inline-flex items-center gap-2 text-[12px] font-semibold text-text-secondary">
          <Input unstyled
            // A DOM property with no attribute — written on every commit by
            // the ref callback (it mounts with select mode), not held in state.
            ref={(el) => {
              if (el) el.indeterminate = mixed
            }}
            type="checkbox"
            checked={rows.length > 0 && visibleSelected === rows.length}
            onChange={onToggleAll}
            className="size-4 accent-control-on"
          />
          Select all visible ({rows.length})
        </label>
      )}
      <ul
        ref={gridRef}
        role="list"
        aria-label="Images"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={clsx(
          'grid grid-cols-2 gap-4 rounded-xl outline-none md:grid-cols-3',
          compact ? 'lg:grid-cols-2 2xl:grid-cols-3' : 'xl:grid-cols-4 2xl:grid-cols-5',
        )}
      >
        {rows.map((asset) => (
          <MediaTile
            key={asset.id}
            asset={asset}
            usedBy={usersOf(asset.id, items).length}
            open={openId === asset.id}
            selectMode={selectMode}
            checked={selected.has(asset.id)}
            onOpen={() => onOpen(asset.id)}
            onToggle={() => onToggle(asset.id)}
          />
        ))}
      </ul>
    </div>
  )
}
