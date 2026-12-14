import { publishBlockers } from '@/lib/publishReadiness'
import { ConfirmDialog } from '@/components/ui'
import { useSettings } from '@/state/settingsStore'
import { EmptyState } from '@/components/ui/Feedback'
import { LiveMessage, Badge, Button, buttonClass, Chip, Panel, Input, Select, Checkbox, StatusBadge } from '@/components/ui'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { useContentItems, dispatchContent, canRoleDispatch } from '@/state/contentStore'
import { useRole } from '@/state/session'
import { clearCuts, clearFilter, useFilters } from '@/state/filtersStore'
import { activeFilterChips, filterContent } from '@/lib/metrics/filter'
import { useFilterUrlSync } from '@/components/chart/FilterBar'
import { contentSummary } from '@/lib/contentActions'
import { ContentFilterSheet } from '@/screens/content/ContentFilterSheet'

import { AppImage } from '@/components/AppImage'
import { SELECTED_CHIP } from '@/theme/stateClasses'
import { SelectedCheck } from '@/components/ui/SelectedCheck'
import {
  KIND_LABEL, KIND_ROUTE, ROUTE_KIND,
  titleFor, thumbnailFor, categoryFor, restaurantNameFor, hackCountFor,
} from '@/lib/contentDisplay'
import {
  DEFAULT_QUERY,
  VIEWS,
  applyQuery,
  hasActiveFilters,
  isSortKey,
  isViewId,
  viewCounts,
  type ContentQuery,
  type SortDir,
  type SortKey,
} from '@/lib/contentViews'
import { mealCategoryLabels } from '@/data/seed'
import { STATUS_LABEL, legalTargetsFor, partitionByTransition, type ContentItem, type ContentKind, type ContentStatus } from '@/models/content'

import { useAssets } from '@/state/assetStore'
import { useStudioReviews } from '@/state/studioReviews'
import { imageProduction, type ImageStage } from '@/lib/imageProduction'
import { ImageStatusBadge } from '@/components/ui/StatusBadge'

import './contentCatalogue.css'

const TABS: ContentKind[] = ['recipe', 'hack', 'restaurant']
/** The views worth one tap; the rest are in the Search & filter panel. */
const CREATE_ROUTES = {
  recipe: '/create?kind=recipes', hack: '/create?kind=hacks', restaurant: '/content/restaurants/new',
} as const


/** A new column starts on the direction that puts the interesting rows
 * first: newest edits, biggest numbers, earliest in the lifecycle. */
function SortHeader({
  label,
  sortKey,
  active,
  dir,
  onSort,
  align = 'left',
  className,
}: {
  label: string
  sortKey: SortKey
  active: boolean
  dir: SortDir
  onSort: (key: SortKey) => void
  align?: 'left' | 'right'
  className?: string
}) {
  return (
    <th className={clsx('px-3 py-2 font-semibold', className)} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <Button variant="plain"
        type="button"
        onClick={() => onSort(sortKey)}
        className={`flex w-full items-center gap-1 font-semibold text-inherit hover:text-text-primary ${align === 'right' ? 'justify-end' : ''}`}
      >
        {label}
        <span aria-hidden className={active ? 'text-text-primary' : 'opacity-0'}>
          {dir === 'asc' ? '↑' : '↓'}
        </span>
      </Button>
    </th>
  )
}

function defaultDirFor(key: SortKey): SortDir {
  return key === 'updated' || key === 'calories' ? 'desc' : 'asc'
}

const STATUSES_ALL = ['draft', 'in_review', 'approved', 'published', 'unpublished'] as const
const isStatus = (v: string | null): v is ContentStatus =>
  v !== null && (STATUSES_ALL as readonly string[]).includes(v)

export function ContentList() {
  const [filterOpen, setFilterOpen] = useState(false)
  useFilterUrlSync()
  const assets = useAssets()
  const reviews = useStudioReviews()
  const { kind: kindParam } = useParams<{ kind: string }>()
  const kind = kindParam ? ROUTE_KIND[kindParam] : undefined
  const role = useRole()
  const allRaw = useContentItems()
  const globalFilters = useFilters()
  /** The page's own view chips and search sit on top of the console-wide
   * catalogue cuts, so a status chosen here is still chosen on Content
   * Performance. */
  const allItems = filterContent(allRaw, globalFilters)
  const navigate = useNavigate()

  /**
   * Search and status live in the URL, not local state.
   *
   * Overview promises "deep-links into the content list pre-filtered to that
   * status"; with the filter in `useState` that link landed on an unfiltered
   * list and the reader had to re-find the rows by hand. In the URL the
   * promise holds, and a filtered view can be linked or reloaded.
   */
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const sortParam = params.get('sort')
  const viewParam = params.get('view')

  const query: ContentQuery = {
    search: params.get('q') ?? '',
    status: isStatus(statusParam) ? statusParam : 'all',
    category: params.get('category') ?? 'all',
    author: params.get('author') ?? 'all',
    view: isViewId(viewParam) ? viewParam : 'all',
    sort: isSortKey(sortParam) ? sortParam : DEFAULT_QUERY.sort,
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
  }

  const patchParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    if (!('page' in patch)) next.delete('page')
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || v === 'all') next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }

  /** Clicking the active column flips direction; a new column starts on the
   * direction that reads as "most interesting first" for that field —
   * newest, largest, earliest in the lifecycle. */
  const setSort = (key: SortKey) => {
    const dir: SortDir =
      query.sort === key ? (query.dir === 'asc' ? 'desc' : 'asc') : defaultDirFor(key)
    patchParams({ sort: key === DEFAULT_QUERY.sort ? null : key, dir: dir === 'desc' ? null : dir })
  }
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [unpublishing, setUnpublishing] = useState(false)
  const settings = useSettings()
  /** Declared with the other hooks — everything below the `kind` guard runs
   * conditionally, and a hook there changes order between renders. */
  /** Tagged with the kind it describes: the note outlived a tab switch and
   * reported an action taken on recipes while showing fast hacks. */
  const [bulkNote, setBulkNote] = useState<{ kind: ContentKind; text: string } | null>(null)

  if (!kind) return <Navigate to="/content/recipes" replace />

  const kindItems = allItems.filter((i) => i.kind === kind)
  const production = new Map(kindItems.map(item => [item.id, imageProduction(item, assets, reviews[item.id])]))
  const imageGaps = kindItems.filter(item => item.kind !== 'restaurant' && production.get(item.id)?.gap).length
  const rows = applyQuery(kindItems, query.view === 'missing_image' ? { ...query, view: 'all' } : query)
    .filter(item => query.view !== 'missing_image' || (item.kind !== 'restaurant' && production.get(item.id)?.gap))
  const counts = { ...viewCounts(kindItems), missing_image: imageGaps }
  const pageCount = Math.max(1, Math.ceil(rows.length / 20))
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(params.get('page')) || 1)))
  const visibleRows = rows.slice((page - 1) * 20, page * 20)

  const hasAnyContent = allRaw.some(item => item.kind === kind)
  const hasFilters = hasActiveFilters(query) || activeFilterChips(globalFilters, ['catalogue']).some(chip => chip.key !== 'kind')
  const search = query.search
  const summary = contentSummary(allItems)
  const totalGaps = allItems.filter(item => item.kind !== 'restaurant' && imageProduction(item, assets, reviews[item.id]).gap).length
  /** What is currently narrowing the list, one removable chip each. */
  const activeChips = [
    ...(search.trim() ? [{ id: 'q', label: 'Search', value: search.trim(), clear: () => patchParams({ q: null }) }] : []),
    ...(query.view !== 'all' ? [{ id: 'view', label: 'Show', value: VIEWS.find(v => v.id === query.view)?.label ?? query.view, clear: () => patchParams({ view: null }) }] : []),
    ...activeFilterChips(globalFilters, ['catalogue']).filter(chip => chip.key !== 'kind').map(chip => ({ id: chip.key, label: chip.label, value: chip.value, clear: () => clearFilter(chip.key) })),
  ]

  const refinementCount = activeChips.filter(chip => !['q', 'view'].includes(chip.id)).length

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const clearFilters = () => {
    clearCuts(['status', 'category', 'author', 'diet'])
    patchParams({ q: null, status: null, category: null, author: null, view: null })
  }

  const canBulk = role === 'admin' && canRoleDispatch(role, 'bulkSetStatus')

  /**
   * The selection is intersected with the rows on screen rather than cleared
   * when they change.
   *
   * `/content/:kind` keeps this component mounted across the kind tabs, so
   * `selected` survived a tab switch and the toolbar reported a count for
   * rows nobody could see — and acted on them. Deriving makes a stale id
   * inert on its own, and covers the search, the view chips and the
   * catalogue filters for free. (An effect that cleared the set would be the
   * wrong tool: it fires after the wrong thing has already rendered.)
   */
  const selectedRows = visibleRows.filter((r) => selected.has(r.id))
  /** Only statuses something in the selection can actually reach. The
   * reducer rejects an illegal move by throwing inside its map, which
   * discarded the whole batch from an event handler with nothing on screen
   * to explain it — so the illegal option must not be offered at all. */
  // Sending back needs a reason, which only the review screen collects.
  const bulkTargets = legalTargetsFor(selectedRows).filter((status) => status !== 'draft')

  const bulkSetStatus = (status: ContentStatus) => {
    const { legal } = partitionByTransition(selectedRows, status)
    const needsChecklist = status === 'published' || status === 'in_review'
    const allowed = legal.filter((item) => {
      return !needsChecklist || publishBlockers(item, settings.requiredForPublish, reviews, assets).length === 0
    })
    if (allowed.length > 0) {
      dispatchContent({ type: 'bulkSetStatus', ids: allowed.map((i) => i.id), status })
    }
    const skipped = selectedRows.length - allowed.length
    setBulkNote({
      kind,
      text:
        `${allowed.length} moved to ${STATUS_LABEL[status].toLowerCase()}.` +
        (skipped ? ` ${skipped} skipped: open ${skipped === 1 ? 'it' : 'them'} to finish missing details or check the current status.` : ''),
    })
    setSelected(new Set())
    setUnpublishing(false)
  }

  return (
    <div className="content-catalogue">
      <header className="cc-index-header">
        <div><h1>Content</h1><p>Manage recipes, Fast Hacks, and restaurants.</p></div>
        <div className="cc-index-actions">
          <Link to="/content/import" className={buttonClass({ variant: 'secondary' })}>Bulk import</Link>
          <Link to={CREATE_ROUTES[kind]} className={buttonClass({ variant: 'primary' })}>
            {kind === 'restaurant' ? '+ Add restaurant' : '+ Create content'}
          </Link>
        </div>
      </header>

      <details className="cc-overview">
        <summary>Content overview <span>{summary.inReview} waiting for review</span></summary>
        <section className="cc-summary" aria-label="Content at a glance">
        <div><span>Recipes</span><strong>{summary.recipes.total}</strong><small>{summary.recipes.live} live</small></div>
        <div><span>Fast hacks</span><strong>{summary.hacks.total}</strong><small>{summary.hacks.live} live</small></div>
        <div><span>Waiting for review</span><strong>{summary.inReview}</strong><small>{summary.drafts} {summary.drafts === 1 ? 'draft' : 'drafts'} in progress</small></div>
        <div><span>Need a photo</span><strong>{totalGaps}</strong><small><Link to="/studio">Open Image Studio</Link></small></div>
        </section>
      </details>

      <section className="cc-collection" aria-labelledby="cc-catalogue-title">
      <header className="cc-collection-heading"><h2 id="cc-catalogue-title">Content library</h2><Link to="/media">Media library <span aria-hidden="true">↗</span></Link></header>

      {/* Kept as <Link>s rather than <Tabs>: the tabs are real routes, so a
          reader can middle-click or open one in a new window. aria-current
          marks the active one. */}
      <nav aria-label="Content type" className="cc-kind-nav">
        {TABS.map((t) => (
          <Link
            key={t}
            to={`/content/${KIND_ROUTE[t]}`}
            aria-current={t === kind ? 'page' : undefined}
            className={clsx(
              'flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
              t === kind
                ? SELECTED_CHIP
                : 'border-border-default bg-surface-card text-text-secondary hover:text-text-primary',
            )}
          >
            {t === kind && <SelectedCheck />}
            {KIND_LABEL[t]}
            <span className="cc-kind-count">{allItems.filter(item => item.kind === t).length}</span>
          </Link>
        ))}
      </nav>

      <div className="cc-controls">
        <div className="cc-toolbar">
          <Input className="cc-search" type="search" aria-label="Search content by title" placeholder="Search content…" value={search} onChange={event => patchParams({ q: event.target.value })} />
          <Select className="cc-view-select" aria-label="Show content" value={query.view} onChange={event => patchParams({ view: event.target.value })}>
            {VIEWS.map(view => <option key={view.id} value={view.id}>{view.id === 'all' ? 'All statuses' : view.label}</option>)}
          </Select>
          <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setFilterOpen(true)}>
            Filters{refinementCount > 0 && <Badge variant="count">{refinementCount}</Badge>}
          </Button>
          <span className="cc-result-count">{rows.length} {rows.length === 1 ? 'item' : 'items'}</span>
        </div>
        {hasFilters && <div className="cc-applied" aria-label="Applied filters">
          {activeChips.map(chip => <Chip key={chip.id} selected icon="close" onClick={chip.clear} title={'Remove ' + chip.label.toLowerCase()}>
            <span className="font-normal opacity-80">{chip.label}</span><span className="first-letter:uppercase">{chip.value}</span><span className="sr-only">Remove filter</span>
          </Chip>)}
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>
        </div>}
        {canBulk && selectedRows.length > 0 && (
          <div className="cc-bulk flex flex-wrap items-center gap-2 rounded-lg border border-border-default bg-surface-white px-2 py-1">
            <span className="text-[12px] text-text-secondary">
              {selectedRows.length} selected
            </span>
            {bulkTargets.length === 0 ? (
              <span className="text-[12px] text-text-secondary">No shared next step</span>
            ) : (
              bulkTargets.map((s) => (
                <Button key={s} variant="ghost" size="sm" onClick={() => (s === 'unpublished' ? setUnpublishing(true) : bulkSetStatus(s))}>
                  Move to {STATUS_LABEL[s].toLowerCase()}
                </Button>
              ))
            )}
            <Button variant="plain"
              type="button"
              onClick={() => setSelected(new Set())}
              className="text-[12px] font-semibold text-primary underline"
            >
              Clear
            </Button>
          </div>
        )}
      </div>
      {filterOpen && <ContentFilterSheet open onClose={() => setFilterOpen(false)} search={search} view={query.view} counts={counts} items={allRaw.filter(item => item.kind === kind)} onApply={({ search: nextSearch, view }) => patchParams({ q: nextSearch, view })} />}

      {unpublishing && <ConfirmDialog title={`Unpublish ${selectedRows.filter(row => row.status === 'published').length} item(s)?`} confirmLabel="Unpublish" onCancel={() => setUnpublishing(false)} onConfirm={() => bulkSetStatus('unpublished')}>People will no longer see them. You can publish them again later.</ConfirmDialog>}
      {bulkNote?.kind === kind && (
        <LiveMessage as="p" role="status" className="mb-3 rounded-lg bg-status-review-fill px-3 py-2 text-[12px] text-status-review-text">
          {bulkNote.text}
        </LiveMessage>
      )}

      {rows.length === 0 ? (
        <EmptyState kind={hasAnyContent && hasFilters ? 'filtered' : 'empty'} title={hasAnyContent && hasFilters ? 'No ' + KIND_LABEL[kind].toLowerCase() + ' match these filters.' : 'No ' + KIND_LABEL[kind].toLowerCase() + ' yet.'}
          description={hasAnyContent && hasFilters ? 'Try another title or remove a filter.' : 'Create or import content to get started.'}
          actions={hasAnyContent && hasFilters ? <Button variant="secondary" onClick={clearFilters}>Clear filters</Button> : <Link to={CREATE_ROUTES[kind]} className={buttonClass({ variant: 'primary' })}>Create the first one</Link>} />
      ) : (
        <Panel padding="none" className="cc-table">
          <table aria-label={`${KIND_LABEL[kind]} results`} className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-border-divider bg-surface-white text-[12px] font-semibold text-text-secondary">
                {canBulk && <th className="w-9 px-3 py-2"><Checkbox aria-label="Select all visible items" indeterminate={visibleRows.some(item => selected.has(item.id)) && !visibleRows.every(item => selected.has(item.id))} checked={visibleRows.length > 0 && visibleRows.every(item => selected.has(item.id))} onChange={event => setSelected(event.target.checked ? new Set(visibleRows.map(item => item.id)) : new Set())} /></th>}
                {kind !== 'restaurant' && <th className="cc-col-thumb px-3 py-2" />}
                <SortHeader
                  label={kind === 'restaurant' ? 'Name' : 'Title'}
                  sortKey="title"
                  active={query.sort === 'title'}
                  dir={query.dir}
                  onSort={setSort}
                />
                {kind === 'hack' && <th className="cc-secondary-column px-3 py-2 font-semibold">Restaurant</th>}
                {kind === 'restaurant' && (
                  <>
                    <th className="cc-secondary-column px-3 py-2 font-semibold">Cuisine</th>
                    <th className="cc-secondary-column px-3 py-2 font-semibold">Hacks</th>
                  </>
                )}
                {kind === 'recipe' && (
                  <>
                    <SortHeader
                      label="Category" className="cc-secondary-column"
                      sortKey="category"
                      active={query.sort === 'category'}
                      dir={query.dir}
                      onSort={setSort}
                    />
                  </>
                )}
                <SortHeader
                  label="Status" className="cc-status-column"
                  sortKey="status"
                  active={query.sort === 'status'}
                  dir={query.dir}
                  onSort={setSort}
                />
                {kind !== 'restaurant' && <th scope="col" className="px-3 py-2">Photo status</th>}
                <SortHeader
                  label="Updated" className="cc-secondary-column"
                  sortKey="updated"
                  active={query.sort === 'updated'}
                  dir={query.dir}
                  onSort={setSort}
                />
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((item) => (
                <Row
                  key={item.id}
                  item={item}
                  kind={kind}
                  canBulk={canBulk}
                  checked={selected.has(item.id)}
                  onToggle={() => toggle(item.id)}
                  onOpen={() => navigate(`/content/${KIND_ROUTE[kind]}/${item.id}`)}
                  allItems={allItems}
                  imageStage={production.get(item.id)?.stage ?? 'missing'}
                />
              ))}
            </tbody>
          </table>
        </Panel>
      )}
      <footer className="cc-pagination"><LiveMessage as="p" role="status">{rows.length ? `${(page - 1) * 20 + 1}–${Math.min(page * 20, rows.length)} of ${rows.length} items` : '0 items'}</LiveMessage><div><Button variant="plain" type="button" disabled={page <= 1} onClick={() => patchParams({ page: String(page - 1) })}>← Previous</Button><span>Page {page} of {pageCount}</span><Button variant="plain" type="button" disabled={page >= pageCount} onClick={() => patchParams({ page: String(page + 1) })}>Next →</Button></div></footer>
      </section>
    </div>
  )
}

function Row({
  item, kind, canBulk, checked, onToggle, onOpen, allItems, imageStage,
}: {
  item: ContentItem
  kind: ContentKind
  canBulk: boolean
  checked: boolean
  onToggle: () => void
  onOpen: () => void
  allItems: ContentItem[]
  imageStage: ImageStage
}) {
  const thumb = thumbnailFor(item)
  const title = titleFor(item).trim() || 'Untitled draft'
  const category = categoryFor(item) ? mealCategoryLabels[categoryFor(item) as keyof typeof mealCategoryLabels] : '—'
  return (
    <tr
      className="cursor-pointer border-b border-border-divider last:border-0 hover:bg-background-warm"
      onClick={onOpen}
    >
      {canBulk && (
        <td className="px-3" onClick={(e) => e.stopPropagation()}>
          <Input unstyled type="checkbox" aria-label={`Select ${titleFor(item).trim() || 'untitled item'}`} checked={checked} onChange={onToggle} />
        </td>
      )}
      {kind !== 'restaurant' && (
        <td className="cc-col-thumb px-3">
          <AppImage src={thumb ?? ''} alt="" className="h-8 w-8 rounded-md object-cover" />
        </td>
      )}
      <td className="cc-col-title px-3 font-semibold text-text-primary">
        <Link
          to={`/content/${KIND_ROUTE[item.kind]}/${item.id}`}
          onClick={(event) => event.stopPropagation()}
          className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
        >
          {title}
        </Link>
        <span className="cc-mobile-meta">{kind === 'hack' ? restaurantNameFor(item) : item.kind === 'restaurant' ? item.payload.cuisine : category !== '—' ? category : null}</span>
        <span className="cc-mobile-status"><StatusBadge status={item.status} /></span>
      </td>
      {kind === 'hack' && <td className="cc-secondary-column px-3 text-text-secondary">{restaurantNameFor(item)}</td>}
      {kind === 'restaurant' && item.kind === 'restaurant' && (
        <>
          <td className="cc-secondary-column px-3 text-text-secondary">{item.payload.cuisine}</td>
          <td className="cc-secondary-column px-3 text-text-secondary">{hackCountFor(item.payload.id, allItems)}</td>
        </>
      )}
      {kind === 'recipe' && (
        <>
          <td className="cc-secondary-column px-3 text-text-secondary">
            {category}
          </td>
        </>
      )}
      <td className="cc-status-column px-3">
        <StatusBadge status={item.status} />
      </td>
      {kind !== 'restaurant' && <td className="px-3" onClick={event => event.stopPropagation()}><Link to={'/create/' + KIND_ROUTE[kind] + '/' + encodeURIComponent(item.id) + '?step=photo'} aria-label={`Open image for ${title}`} className={'cc-image-stage cc-image-' + imageStage}><ImageStatusBadge stage={imageStage} /><span aria-hidden> ↗</span></Link></td>}
      <td className="cc-secondary-column px-3 text-text-secondary">{new Date(item.updatedAt).toLocaleDateString()}</td>
    </tr>
  )
}
