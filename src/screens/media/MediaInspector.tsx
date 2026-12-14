import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { AppImage } from '@/components/AppImage'
import { Button } from '@/components/ui'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import type { AltDraft } from '@/screens/media/useAltDraft'
import { AltTextEditor } from '@/screens/media/AltTextEditor'
import { AssetDetails } from '@/screens/media/AssetDetails'
import { nameOf } from '@/screens/media/MediaTile'

const TYPING = /^(INPUT|SELECT|TEXTAREA)$/

/**
 * One image, in full: the picture, its alt text (editable), where it came
 * from, what uses it, and whether it can go.
 *
 * A side panel from `lg` so the grid stays usable beside it; a full-screen
 * sheet below. Mounted per image (keyed by id), so focus lands on the heading
 * each time an image opens. Every way out — Previous, Next, Close, Escape —
 * goes through the draft guard, so an unsaved alt edit is never lost.
 */
export function MediaInspector({
  asset,
  assets,
  items,
  prevId,
  nextId,
  canDelete,
  draft,
  onDelete,
}: {
  asset: Asset
  assets: Asset[]
  items: ContentItem[]
  prevId: string | null
  nextId: string | null
  canDelete: boolean
  draft: AltDraft
  onDelete: () => void
}) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const promptRef = useRef<HTMLParagraphElement | null>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])
  useEffect(() => {
    if (draft.pending) promptRef.current?.focus()
  }, [draft.pending])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      draft.request(null)
      return
    }
    if (TYPING.test((e.target as HTMLElement).tagName)) return
    if (e.key === 'ArrowLeft' && prevId) {
      e.preventDefault()
      draft.request(prevId)
    } else if (e.key === 'ArrowRight' && nextId) {
      e.preventDefault()
      draft.request(nextId)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={headingId}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-40 flex flex-col border-border-default bg-surface-card shadow-raised lg:left-auto lg:w-[440px] lg:border-l"
    >
      <div className="flex shrink-0 items-center gap-1 border-b border-border-divider px-4 py-2.5">
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="mr-auto rounded-md text-[15px] font-bold text-brand-navy outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Image details
        </h2>
        <Button
          variant="ghost"
          size="sm"
          icon="back"
          aria-label="Previous image"
          disabled={!prevId}
          onClick={() => prevId && draft.request(prevId)}
          className="w-8 px-0"
        />
        <Button
          variant="ghost"
          size="sm"
          icon="next"
          aria-label="Next image"
          disabled={!nextId}
          onClick={() => nextId && draft.request(nextId)}
          className="w-8 px-0"
        />
        <Button variant="ghost" size="sm" icon="close" aria-label="Close" onClick={() => draft.request(null)} className="w-8 px-0" />
      </div>

      {draft.pending && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-divider bg-background-warm px-4 py-2.5">
          <p
            ref={promptRef}
            tabIndex={-1}
            className="mr-auto rounded-md text-[13px] font-semibold text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Save changes to alt text?
          </p>
          <Button variant="secondary" size="sm" disabled={draft.empty} onClick={draft.saveAndContinue}>
            Save
          </Button>
          <Button variant="ghost" size="sm" onClick={draft.discard}>
            Discard
          </Button>
          <Button variant="ghost" size="sm" onClick={draft.cancel}>
            Keep editing
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <AppImage
          src={assetRef(asset.id)}
          alt={nameOf(asset)}
          className="aspect-[4/3] w-full rounded-lg bg-surface-white object-contain"
        />
        <AltTextEditor draft={draft} />
        <AssetDetails asset={asset} assets={assets} items={items} canDelete={canDelete} onDelete={onDelete} />
      </div>
    </div>
  )
}
