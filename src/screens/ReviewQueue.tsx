import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { canRoleDispatch, dispatchContent, useContentItems } from '@/state/contentStore'
import { AppImage } from '@/components/AppImage'
import { titleFor, thumbnailFor, KIND_LABEL } from '@/lib/contentDisplay'
import { Input } from '@/components/ui/Field'
import { useStudioReviews } from '@/state/studioReviews'
import { publishBlockers } from '@/lib/publishReadiness'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { useRole } from '@/state/session'
import { clearCuts as clearCatalogueCuts, useFilters } from '@/state/filtersStore'
import { useSettings } from '@/state/settingsStore'
import { useAssets } from '@/state/assetStore'
import { CATALOGUE_KEYS, filterContent, hasCatalogueCut } from '@/lib/metrics/filter'
import { ageDays, waitingSince } from '@/lib/reviewQueue'
import { needsAttention, queueFlags, type QueueFlag } from '@/lib/queueFlags'
import { asDecisionState, decisionNotice } from '@/screens/review/decisionNotice'
import { activeCutCount, applyCuts, cutCounts, cutsFrom } from '@/screens/queue/queueCuts'
import { ApprovedNotice, QueueHeader, type BacklogSummary } from '@/screens/queue/QueueHeader'
import { QueueFilters } from '@/screens/queue/QueueFilters'
import { QueueList } from '@/screens/queue/QueueList'
import { QueueEmpty } from '@/screens/queue/QueueEmpty'
import { BulkBar } from '@/screens/queue/BulkBar'

/** §7 A-07 — everything at `in_review`, oldest first. Editors can open this
 * read-only (no approve/reject controls, decided per-row in A-08 — the
 * queue itself never needed to change for that: the capability check lives
 * where the buttons would render, not in what's listed here). */
export function ReviewQueue() {
  const items = useContentItems()
  const assets = useAssets()
  const studioReviews=useStudioReviews()
  const role = useRole()
  const { requiredForPublish } = useSettings()
  const navigate = useNavigate()
  /** Set by Review Detail when the last waiting item was just decided. */
  const location = useLocation()
  const caughtUp = asDecisionState(location.state).caughtUp === true
  const decidedNote = decisionNotice(location.state)
  const [previewId,setPreviewId] = useState<string | undefined>()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [approvedCount, setApprovedCount] = useState<number | null>(null)
  /** The content list already had bulk status change; the queue — where a
   * reviewer actually works through a backlog — did not, so clearing ten
   * approvals meant ten round trips through the detail screen. */
  const canApproveBulk = role === 'admin' && canRoleDispatch(role, 'bulkSetStatus')

  /**
   * Kind, author and category come from the console-wide catalogue filters
   * now, not from five `useState` selects of this screen's own. They were
   * duplicating keys that already exist in `GlobalFilters`, so an author cut
   * set on Content Management did not carry here, this screen's own cuts
   * reset the moment you navigated away, and a filtered queue could not be
   * sent to anyone.
   *
   * Status is excluded: this screen *is* the `in_review` status, so the only
   * thing that filter could do here is empty the page.
   */
  const globalFilters = useFilters()
  const catalogueCuts = { ...globalFilters, status: null }

  /**
   * Age band, source, image and order stay local to this screen — they are
   * ways of working a queue, not cuts of the catalogue — but they live in the
   * URL so "everything overdue from imports" is a link, like every other view
   * in the console.
   */
  const [params, setParams] = useSearchParams()
  const stage=params.get('stage')==='publish'?'publish':'review'
  const canBulk=stage==='review'&&canApproveBulk
  const urlCuts=cutsFrom(params)
  const cuts=stage==='publish'?{...urlCuts,age:'all' as const}:urlCuts
  const query=params.get('q')??''
  const term=query.trim().toLowerCase()
  const oldestFirst = params.get('order') !== 'newest'

  const patch = (next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === 'all') merged.delete(k)
      else merged.set(k, v)
    }
    setParams(merged, { replace: true })
  }

  /** In review after the catalogue cuts — the base every page-local count is
   * taken from. */
  const catalogued = useMemo(
    () => filterContent(items, catalogueCuts).filter((i) => i.status === (stage==='publish'?'approved':'in_review') && (!term || [titleFor(i),KIND_LABEL[i.kind],i.author].some(value=>value.toLowerCase().includes(term)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, globalFilters,stage,term],
  )

  const queue = useMemo(
    () =>
      applyCuts(catalogued, assets, cuts).sort((a, b) => {
        const diff = new Date(stage==='publish'?a.updatedAt:waitingSince(a)).getTime() - new Date(stage==='publish'?b.updatedAt:waitingSince(b)).getTime()
        return oldestFirst ? diff : -diff
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogued, assets, cuts.age, cuts.source, cuts.image, oldestFirst,stage],
  )

  const counts = useMemo(
    () => cutCounts(catalogued, assets, cuts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogued, assets, cuts.age, cuts.source, cuts.image],
  )

  /** The unfiltered backlog, so a filtered view says what it is hiding —
   * "2 of 3" reads very differently from a bare "2" when you are deciding
   * whether the queue is under control. */
  const inReview = useMemo(() => items.filter((i) => i.status === 'in_review'), [items])
  const totalInReview = inReview.length
  const approved = useMemo(()=>items.filter(item => item.status === 'approved'),[items])
  const blockersById=useMemo(()=>new Map(approved.map(item=>[item.id,publishBlockers(item,requiredForPublish,studioReviews,assets).length])),[approved,requiredForPublish,studioReviews,assets])

  const flagsById = useMemo(
    () => new Map<string, QueueFlag[]>([...inReview,...approved].map((i) => [i.id, queueFlags(i, assets, requiredForPublish)])),
    [inReview,approved,assets, requiredForPublish],
  )

  const summary = useMemo((): BacklogSummary => {
    const s = { waiting: inReview.length, overdue: 0, aging: 0, attention: 0 }
    for (const i of inReview) {
      const days = ageDays(waitingSince(i))
      // Bands, not thresholds: an overdue item is not also counted as aging.
      if (days > 14) s.overdue++
      else if (days > 3) s.aging++
      if (needsAttention(flagsById.get(i.id) ?? [])) s.attention++
    }
    return s
  }, [inReview, flagsById])

  /** Intersected with what is on screen, for the same reason as the content
   * list: a selection that survives a filter change acts on rows nobody can
   * see. */
  const selectedRows = queue.filter((i) => selected.has(i.id))
  const flaggedIds = selectedRows.filter((i) => needsAttention(flagsById.get(i.id) ?? [])).map((i) => i.id)

  const approveSelected = () => {
    const ids = selectedRows.map((i) => i.id)
    dispatchContent({ type: 'bulkSetStatus', ids, status: 'approved' })
    setSelected(new Set())
    setApprovedCount(ids.length)
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  /** Adds or removes only the visible ids; a selection made under another
   * filter is left alone (and is still never acted on while hidden). */
  const toggleAllVisible = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      const allVisible = queue.every((i) => prev.has(i.id))
      for (const i of queue) {
        if (allVisible) next.delete(i.id)
        else next.add(i.id)
      }
      return next
    })

  const clearCuts = () => patch({ ...(stage==='review'?{age:null}:{}),source:null,image:null,q:null })
  const showBar = canBulk && selectedRows.length > 0
  const previewItem = queue.find(item=>item.id===previewId) ?? queue[0]

  return (
    <div className="min-w-0 pb-6">
      <QueueHeader
        summary={summary}
        shown={queue.length}
        oldestFirst={oldestFirst}
        stage={stage}
        approvedCount={approved.length}
        onStage={next=>{if(next!==stage){setSelected(new Set());patch({stage:next==='publish'?'publish':null})}}}
        onStart={queue.length > 0 ? () => navigate(`/review/${encodeURIComponent(queue[0].id)}`) : undefined}
      />

      {approvedCount !== null && <ApprovedNotice count={approvedCount} onDismiss={() => setApprovedCount(null)} />}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="relative w-full sm:w-64 sm:shrink-0"><HugeiconsIcon icon={AppIcons.search} size={17} strokeWidth={1.8} aria-hidden className="pointer-events-none absolute left-3 top-3.5 text-text-secondary"/><Input type="search" aria-label="Search review items" placeholder="Search title, type or author" value={query} onChange={event=>patch({q:event.target.value||null})} className="w-full pl-10 pr-3"/></div>
        <div className="min-w-0 flex-1"><QueueFilters cuts={cuts} counts={counts} oldestFirst={oldestFirst} canBulk={canBulk} onPatch={patch} showAge={stage==='review'}/></div>
      </div>
      {showBar && <BulkBar selectedIds={selectedRows.map(i=>i.id)} flaggedIds={flaggedIds} onApprove={approveSelected} onClear={()=>setSelected(new Set())} onOpen={id=>navigate(`/review/${encodeURIComponent(id)}`)}/>}
      {queue.length === 0 ? (
        <QueueEmpty
          // Only when nothing at all is waiting: a view emptied by a filter is
          // not a caught-up reviewer, and saying so would hide the backlog.
          state={stage==='publish' ? approved.length>0?'filtered':'nothingApproved' : caughtUp && totalInReview === 0 ? 'caughtUp' : totalInReview > 0 ? 'filtered' : 'nothing'}
          decidedNote={decidedNote}
          localCutsActive={activeCutCount(cuts) > 0 || Boolean(term)}
          catalogueCutsActive={hasCatalogueCut(catalogueCuts)}
          onClearCuts={clearCuts}
          // Status is excluded here, so clearing it would change other pages
          // for nothing on this one.
          onClearCatalogue={() => clearCatalogueCuts(CATALOGUE_KEYS.filter((k) => k !== 'status'))}
        />
      ) : (
        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(260px,.8fr)]"><QueueList
          queue={queue}
          flagsById={flagsById}
          canBulk={canBulk}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAllVisible}
          approved={stage==='publish'}
          publishBlockers={blockersById}
          previewId={previewItem?.id}
          onPreview={setPreviewId}
        />
        {previewItem && <aside aria-label="Queue item preview" className="hidden overflow-hidden rounded-xl border border-border-default bg-surface-card xl:block"><div className="border-b border-border-divider px-4 py-3"><p className="text-xs font-semibold text-text-secondary">Item preview</p></div><AppImage foodArtwork={previewItem.kind!=='restaurant'} src={thumbnailFor(previewItem)??''} alt="" className="aspect-[4/3] w-full object-contain"/><div className="space-y-3 p-4"><p className="text-xs font-semibold text-text-secondary">{KIND_LABEL[previewItem.kind]}</p><h2 className="text-xl font-semibold leading-tight text-brand-navy">{titleFor(previewItem)}</h2><p className="text-sm text-text-secondary">Submitted by {previewItem.author}</p><p className="border-t border-border-divider pt-3 text-xs text-text-secondary">{(flagsById.get(previewItem.id)??[]).map(flag=>flag.label).join(' · ') || 'No review flags in queue'}</p><p className="text-xs text-text-secondary">Open the item to inspect every field and make a decision.</p></div></aside>}</div>
      )}


    </div>
  )
}
