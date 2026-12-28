import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { FoodArtwork } from "@/components/FoodArtwork";
import { Check, BookmarkSimple, DownloadSimple, MagicWand, Sparkle } from '@/theme/AdminGlyphs'
import { API_BASE, type SessionAsset } from '../types'
import { StudioImageActions } from '../ui/studio-image-actions'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'

/** These placeholders describe the requested batch; they do not imply completion. */
export function CandidateSkeleton({ count }: { count: number }) {
  const reduced = useReducedMotion()
  return <section role="status" aria-label="Preparing image candidates" className="space-y-3">
    <p className="text-sm font-semibold text-brand-navy">Preparing {count} image{count === 1 ? '' : 's'}…</p>
    <div aria-hidden className={`grid gap-3 ${count > 1 ? 'grid-cols-2' : 'mx-auto max-w-[25rem] grid-cols-1'}`}>
      {Array.from({ length: count }, (_, index) => <motion.div key={index} initial={false}
        animate={reduced ? { opacity: 1 } : { opacity: [.65, 1, .65] }}
        transition={reduced ? { duration: 0 } : { duration: 1.6, repeat: Infinity, delay: index * .12 }}
        className="aspect-square rounded-xl border border-border-default bg-background-warm" />)}
    </div>
  </section>
}

/** Comparison is a conversation result, not a workflow step. Selecting an
 * option is always reversible and is never the same as applying it. */
export function ImageCandidateGallery({ assets, selected, title, busy, onSelect, onEdit, onSave, onUse }: {
  assets: SessionAsset[]; selected: SessionAsset | null; title: string; busy: boolean;
  onSelect: (asset: SessionAsset) => void; onEdit: (asset: SessionAsset) => void;
  onSave: (asset: SessionAsset) => void; onUse: (asset: SessionAsset) => void;
}) {
  const actionRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!selected || !actionRef.current || !actionRef.current.scrollIntoView) return
    const box = actionRef.current.getBoundingClientRect()
    if (box.top < 0 || box.bottom > window.innerHeight) actionRef.current.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [selected?.id])
  return <section aria-label="Image candidates" className="space-y-3">
    <div className="flex items-start gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Sparkle size={18} aria-hidden /></span><div className="min-w-0"><motion.h3 key={assets.length} initial={reduced ? false : { opacity: .6, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .18 }} className="font-semibold text-sm text-brand-navy">{assets.length===1?'Your image is ready':`${assets.length} image variations`}</motion.h3><p className="text-xs leading-relaxed text-text-secondary">{title} · Select a sample to edit or use. Your dish card is unchanged.</p></div></div>
    {selected&&<div ref={actionRef} className="sticky top-0 z-10 rounded-xl border border-border-default bg-white p-3 shadow-sm">
      <div className="mb-2 flex min-w-0 items-center gap-2"><FoodArtwork alt="" src={API_BASE+selected.image_url} className="size-9 shrink-0 rounded-lg"/><div className="min-w-0"><strong className="block truncate text-xs text-brand-navy">{selected.item_name}</strong><span className="text-xs text-text-secondary">Selected · Not applied</span></div></div>
      <StudioImageActions image={{ imageUrl:API_BASE+selected.image_url, filename:selected.filename }} disabled={busy} onUse={()=>onUse(selected)} onEdit={()=>onEdit(selected)} onSave={()=>onSave(selected)}/>
    </div>}
    <div className={`grid gap-3 ${assets.length>1?'grid-cols-2':'mx-auto max-w-[25rem] grid-cols-1'}`}>
      {assets.map((asset,index)=>{const active=selected?.id===asset.id;return <motion.article key={asset.id} initial={reduced ? false : { opacity: .5, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .2, delay: reduced ? 0 : index * .04 }} className={`group overflow-hidden rounded-xl border bg-white ${active?'border-primary ring-2 ring-primary/15':'border-border-default'}`}>
        <button type="button" disabled={busy} aria-label={`Select image ${index+1}`} aria-pressed={active} onClick={()=>onSelect(asset)} className="relative block aspect-square w-full overflow-hidden bg-[#F7F7F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"><img src={API_BASE+asset.image_url} alt={`${asset.item_name} variation ${index+1}`} className={foodArtworkClass(API_BASE+asset.image_url,"size-full")}/><span className="absolute left-2 top-2 rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-brand-navy">{index+1}</span>{active&&<span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-white"><Check size={14} aria-hidden/></span>}</button>
        <div className="flex flex-col items-start justify-between gap-1 px-2 py-1.5 sm:flex-row sm:items-center sm:px-3"><span className="truncate text-xs font-semibold text-brand-navy">{active?'Selected':`Variation ${index+1}`}</span><div className="flex shrink-0 items-center gap-0.5 sm:gap-1" role="group" aria-label={`Variation ${index+1} actions`}>
          <button type="button" disabled={busy} aria-label={`Edit image ${index+1}`} title="Edit image" onClick={()=>onEdit(asset)} className="grid size-8 place-items-center rounded-lg text-brand-navy hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"><MagicWand size={16} aria-hidden/></button><button type="button" disabled={busy} aria-label={`Save image ${index+1}`} title="Save to library" onClick={()=>onSave(asset)} className="grid size-8 place-items-center rounded-lg text-brand-navy hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"><BookmarkSimple size={16} aria-hidden/></button><a aria-label={`Download image ${index+1}`} title="Download image" href={API_BASE+asset.image_url} download={asset.filename} className="grid size-8 place-items-center rounded-lg text-brand-navy hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"><DownloadSimple size={16} aria-hidden/></a>
        </div></div>
      </motion.article>})}
    </div>

  </section>
}
