import { useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { useSearchParams } from 'react-router-dom'
import { removeAssets, useAssets } from '@/state/assetStore'
import { getContentItems, useContentItems } from '@/state/contentStore'
import { clearCuts as clearCatalogueCuts, useFilters } from '@/state/filtersStore'
import { useRole } from '@/state/session'
import { UploadDialog } from '@/components/UploadDialog'
import { CATALOGUE_KEYS, hasCatalogueCut } from '@/lib/metrics/filter'
import { canDeleteAsset, filterAssets } from '@/lib/assetViews'
import {
  activeLibraryCutCount,
  applyMediaCuts,
  chipCounts,
  cutsFrom,
  librarySummary,
  planBulkDelete,
  sortAssets,
} from '@/screens/media/mediaCuts'
import { MediaHeader, MediaNotice } from '@/screens/media/MediaHeader'
import { StudioTabs } from '@/screens/studio/StudioTabs'
import { MediaFilters } from '@/screens/media/MediaFilters'
import { MediaGrid } from '@/screens/media/MediaGrid'
import { MediaInspector } from '@/screens/media/MediaInspector'
import { MediaEmpty } from '@/screens/media/MediaEmpty'
import { BulkDeleteBar } from '@/screens/media/BulkDeleteBar'
import { useAltDraft } from '@/screens/media/useAltDraft'
import { useSelection } from '@/screens/media/useSelection'
import { useFocusReturn } from '@/screens/media/useFocusReturn'

const deletedMessage = (n: number) => `Deleted ${n} image${n === 1 ? '' : 's'}.`

/**
 * A-16 — the media library.
 *
 * A grid rather than a table: the images are the content, and a filename
 * column says nothing a thumbnail does not. This file owns the data, the URL
 * state (cuts, sort, the open image), the selection and the two deletes; the
 * pieces live in `screens/media/`.
 */
export function MediaLibrary() {
  const assets = useAssets()
  const items = useContentItems()
  const filters = useFilters()
  const role = useRole()
  /** Delete — single or bulk — is admin-only. */
  const isAdmin = role === 'admin'
  const [params, setParams] = useSearchParams()
  const [selectMode, setSelectMode] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [droppedFile, setDroppedFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const gridRef = useRef<HTMLUListElement | null>(null)
  const focus = useFocusReturn()
  /** One delete at a time: a double click must not call removeAssets twice. */
  const deleting = useRef(false)

  /** Page-local cuts in the URL, like the review queue's — ways of working
   * this screen rather than catalogue cuts, but a filtered library (or one
   * open image) should still be a link. Invalid values are ignored. */
  const cuts = useMemo(() => cutsFrom(params), [params])
  const patch = (next: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const merged = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(next)) {
          if (v === null || v === '') merged.delete(k)
          else merged.set(k, v)
        }
        return merged
      },
      { replace: true },
    )

  /** Provisional variants never show — nobody chose them. */
  const library = useMemo(() => assets.filter((a) => a.state === 'library'), [assets])
  const catalogued = useMemo(() => filterAssets(library, filters), [library, filters])
  const rows = useMemo(() => sortAssets(applyMediaCuts(catalogued, items, cuts), cuts.sort), [catalogued, items, cuts])
  const counts = useMemo(() => chipCounts(catalogued, items, cuts), [catalogued, items, cuts])
  const summary = useMemo(() => librarySummary(library, items), [library, items])

  const openId = params.get('asset')
  const openAsset = openId ? library.find((a) => a.id === openId) : undefined
  const at = openAsset ? rows.findIndex((a) => a.id === openAsset.id) : -1

  const draft = useAltDraft(openAsset, (to) => {
    patch({ asset: to })
    if (to !== null || !openAsset) return
    // Closing hands focus back to the tile it came from — or, when that tile
    // is filtered out, to the notice or heading.
    const tile = [...(gridRef.current?.querySelectorAll<HTMLButtonElement>('button[data-asset-id]') ?? [])].find(
      (b) => b.dataset.assetId === openAsset.id,
    )
    if (tile) tile.focus()
    else focus.fallback()
  })

  /** Select needs a grid to select from. */
  const canSelect = isAdmin && rows.length > 0
  const selecting = canSelect && selectMode
  /** Intersected with what is on screen, like the queue: a selection that
   * survives a filter change must never act on images nobody can see. */
  const selection = useSelection(rows)
  const selectedVisible = selection.visible
  const preview = planBulkDelete(selectedVisible, items)
  const showBar = selecting && selectedVisible.length > 0

  const remove = async (ids: string[]): Promise<boolean> => {
    if (deleting.current) return false
    deleting.current = true
    try {
      await removeAssets(ids)
      return true
    } catch (e) {
      setNotice(e instanceof Error ? `Could not delete: ${e.message}` : 'Could not delete.')
      return false
    } finally {
      deleting.current = false
    }
  }

  /** The verdict is recomputed from current content at the click, never
   * trusted from what was rendered. */
  const deleteOpen = async () => {
    if (!isAdmin || !openAsset || !canDeleteAsset(openAsset.id, getContentItems()).allowed) return
    const id = openAsset.id
    if (!(await remove([id]))) return
    draft.release()
    patch({ asset: null })
    selection.drop([id])
    setNotice(deletedMessage(1))
    if (gridRef.current) gridRef.current.focus()
    else focus.fallback()
  }

  /** Same rule as a single delete, applied per image at the click: anything
   * used by a draft or by live content is kept. */
  const deleteSelected = async () => {
    if (!isAdmin) return
    const { deletable } = planBulkDelete(selectedVisible, getContentItems())
    if (deletable.length === 0 || !(await remove(deletable))) return
    if (openId && deletable.includes(openId)) {
      draft.release()
      patch({ asset: null })
    }
    selection.clear()
    setNotice(deletedMessage(deletable.length))
    // The bar that had focus unmounts with the selection.
    focus.fallback()
  }

  const clearLibraryCuts = () => patch({ source: null, usage: null, alt: null, q: null })
  /** Status and diet are not properties of an image, so neither is offered here. */
  const catalogueCuts = { ...filters, status: null, diet: null }

  return (
    <div
      // From lg the inspector is fixed at the viewport's right edge, 440px
      // wide. <main> already pads 32px (lg:px-8), so 440 − 32 + 16px gap =
      // 424px keeps the grid clear of it; a centred max-width main only
      // widens that gap.
      className={clsx(showBar && 'pb-40', openAsset && 'lg:pr-[424px]')}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files[0]
        if (!file) return
        setDroppedFile(file)
        setUploading(true)
      }}
    >
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center border-2 border-dashed border-indicator bg-surface-card/70">
          <p className="text-[15px] font-semibold text-text-primary">Drop to upload</p>
        </div>
      )}

      <MediaHeader
        canSelect={canSelect}
        selectMode={selecting}
        headingRef={focus.headingRef}
        onUpload={() => setUploading(true)}
        onToggleSelect={() => {
          // Leaving select mode drops the selection with it.
          if (selectMode) selection.clear()
          setSelectMode((s) => !s)
        }}
      />

      <StudioTabs />

      {uploading && (
        <UploadDialog
          initialFile={droppedFile ?? undefined}
          onSaved={() => {
            setUploading(false)
            setDroppedFile(null)
          }}
          onClose={() => {
            setUploading(false)
            setDroppedFile(null)
          }}
        />
      )}

      {notice && <MediaNotice message={notice} noticeRef={focus.noticeRef} onDismiss={() => setNotice(null)} />}

      {library.length === 0 ? (
        <MediaEmpty state="library" onUpload={() => setUploading(true)} />
      ) : (
        <>
          <MediaFilters
            cuts={cuts}
            counts={counts}
            total={summary.images}
            shown={rows.length}
            catalogueActive={hasCatalogueCut(catalogueCuts)}
            selectMode={selecting}
            showClear={rows.length > 0}
            onPatch={patch}
          />
          {rows.length === 0 ? (
            <MediaEmpty
              state="filtered"
              libraryCutsActive={activeLibraryCutCount(cuts) > 0}
              catalogueCutsActive={hasCatalogueCut(catalogueCuts)}
              onClearCuts={clearLibraryCuts}
              // Status is excluded here, so clearing it would change other
              // pages for nothing on this one.
              onClearCatalogue={() => clearCatalogueCuts(CATALOGUE_KEYS.filter((k) => k !== 'status' && k !== 'diet'))}
            />
          ) : (
            <MediaGrid
              rows={rows}
              items={items}
              openId={openAsset?.id ?? null}
              compact={openAsset !== undefined}
              selectMode={selecting}
              selected={selection.selected}
              gridRef={gridRef}
              onOpen={draft.request}
              onToggle={selection.toggle}
              onToggleAll={selection.toggleAllVisible}
            />
          )}
          <p className="mt-6 text-[12px] leading-relaxed text-text-tertiary">
            <span className="hidden md:inline">
              {' '}
              Arrows or J/K to move · Enter to {selecting ? 'select' : 'open'}
              {selecting ? ' · X to select' : ''}.
            </span>
          </p>
        </>
      )}

      {openAsset && (
        <MediaInspector
          key={openAsset.id}
          asset={openAsset}
          assets={assets}
          items={items}
          prevId={at > 0 ? rows[at - 1].id : null}
          nextId={at >= 0 && at < rows.length - 1 ? rows[at + 1].id : null}
          canDelete={isAdmin}
          draft={draft}
          onDelete={() => void deleteOpen()}
        />
      )}

      {showBar && (
        <BulkDeleteBar
          selectedIds={selectedVisible}
          deletableCount={preview.deletable.length}
          keptCount={preview.kept.length}
          onDelete={() => void deleteSelected()}
          onClear={selection.clear}
        />
      )}
    </div>
  )
}
