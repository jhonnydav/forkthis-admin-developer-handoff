import { STUDIO_DEMO } from "../demoApi";
import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { FoodArtwork } from "@/components/FoodArtwork";
import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { BookmarkSimple, Check, DownloadSimple, Eye, MagicWand, Sparkle, X } from '@/theme/AdminGlyphs'
import { API_BASE, type SessionAsset } from '../types'

/** A result belongs to a message, never a separate results pane. Historical
 * outputs still have real asset identity; only currently editable outputs
 * can become the next refinement source. No action publishes a dish. */
export function InlinePhotoMessage({asset, label, active, editing, editable, busy, suggestions, onSuggestion, onEdit, onSave, onUse, standalone=false}: {
  asset:SessionAsset; label:string; active?:boolean; editing?:boolean; editable?:boolean; busy:boolean; suggestions?:string[]; onSuggestion?:(text:string)=>void;
  onEdit?:()=>void; onSave:()=>void; onUse:()=>void; standalone?:boolean;
}) {
  const [view,setView]=useState(false)
  const source=API_BASE+asset.image_url
  const ratio=asset.metadata.aspect_ratio==='4:5'?.8:asset.metadata.aspect_ratio==='4:3'?4/3:1
  const action='inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-brand-navy hover:bg-background-warm focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40'
  return <article aria-label={label} data-inline-photo-message data-editing={editing?"true":undefined} className={`w-full overflow-hidden rounded-2xl border bg-white ${editing?"border-accent-button ring-2 ring-accent-button/20":"border-border-default"}`} style={{maxWidth:`min(28rem, ${ratio*48}dvh)`}}>
    {editing&&<div role="status" className="flex items-center gap-2 border-b border-accent-button/30 bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-ink"><MagicWand aria-hidden="true" size={16}/>Editing this image</div>}
    <div className="relative bg-[#F7F7F7]" style={{aspectRatio:ratio}}>
      <button type="button" aria-label={`View ${label.toLowerCase()}`} onClick={()=>setView(true)} className="absolute inset-0 w-full focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2"><img src={source} alt={asset.demo_sample_title??asset.item_name} className={foodArtworkClass(source,"h-full w-full")}/></button>
      <span aria-hidden className="pointer-events-none absolute right-3 top-3 grid size-8 place-items-center rounded-lg border border-border-default bg-white text-brand-navy"><Eye aria-hidden="true" size={16}/></span>
    </div>
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-1 px-3 pt-3 text-xs"><strong className="min-w-0 break-words text-brand-navy">{label}</strong><span className="text-text-secondary">{STUDIO_DEMO?"Illustrative example · ":""}{editing?'Refinement source':active?(standalone?'Selected':'Selected · Draft'):asset.metadata.aspect_ratio}</span></div>
    {asset.demo_sample_title&&<div className="mx-3 mt-2 rounded-lg bg-background-warm px-3 py-2 text-xs text-brand-navy"><strong>Demo sample: {asset.demo_sample_title}</strong><p className="mt-1 text-text-secondary">Placeholder only, not the requested dish.</p></div>}
    {editing&&!!suggestions?.length&&<div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-3 pt-1.5 text-xs text-text-secondary" aria-label="Suggested refinements"><span className="italic">Try:</span>{suggestions.map((text,index)=><span key={text} className="inline-flex items-center gap-2">{index>0&&<span aria-hidden>·</span>}<button type="button" disabled={busy} onClick={()=>onSuggestion?.(text)} className="min-h-8 rounded-sm italic underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-button disabled:opacity-40">{text}</button></span>)}</div>}
    <div role="group" aria-label={`${label} actions`} className="flex flex-wrap items-center gap-1 px-2 py-2">
      {editable&&onEdit&&<button type="button" data-edit-image className={action} aria-label={`Edit ${label.toLowerCase()}`} aria-pressed={Boolean(editing)} disabled={busy||editing} onClick={onEdit}><MagicWand aria-hidden="true" size={15}/>{editing?"Editing":"Edit"}</button>}
      <a aria-label={`Download ${label.toLowerCase()}`} className={action} href={source} download={asset.filename}><DownloadSimple aria-hidden="true" size={15}/>Download</a>
      {!asset.demo_sample_title&&<button type="button" aria-label={`Save ${label.toLowerCase()} to library`} className={action} disabled={busy} onClick={onSave}><BookmarkSimple aria-hidden="true" size={15}/>Save</button>}
      <button type="button" aria-label={`View full ${label.toLowerCase()}`} className={action} onClick={()=>setView(true)}><Eye aria-hidden="true" size={15}/>View</button>
      {standalone&&<button type="button" aria-label={`Build card from ${label.toLowerCase()}`} className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40" disabled={busy||editing} onClick={onUse}><Check aria-hidden="true" size={15}/>Build card</button>}
    </div>
    {!standalone&&<button type="button" aria-label={asset.demo_sample_title?"Use demo sample":`Use ${label.toLowerCase()}`} className="flex min-h-11 w-full items-center justify-center gap-2 border-t border-border-default bg-white px-3 py-2.5 text-sm font-semibold text-brand-navy hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2 disabled:opacity-40" disabled={busy||editing} onClick={onUse}><Check aria-hidden size={16}/>{asset.demo_sample_title?"Use demo sample":"Use image"}</button>}
    {view&&<Dialog aria-label={`View ${asset.item_name}`} onDismiss={()=>setView(false)} className="w-[min(56rem,calc(100vw-2rem))] max-h-[90dvh] p-4"><div className="flex items-center justify-between gap-2 pb-3"><h2 className="text-base font-semibold text-brand-navy">{asset.demo_sample_title?`Demo sample: ${asset.demo_sample_title}`:asset.item_name}</h2><button type="button" aria-label="Close image viewer" onClick={()=>setView(false)} className="grid size-10 place-items-center rounded-xl hover:bg-background-warm"><X aria-hidden="true" size={20}/></button></div><FoodArtwork src={source} alt={asset.demo_sample_title??asset.item_name} className="mx-auto flex max-h-[72dvh] w-full rounded-xl" imageClassName="max-h-[72dvh]"/></Dialog>}
  </article>
}

export function PhotoAssistantMessage({children}:{children:React.ReactNode}) {
  return <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-2.5"><span aria-hidden className="grid size-8 place-items-center rounded-lg bg-accent-soft text-accent-ink"><Sparkle size={18}/></span><div className="min-w-0 space-y-3"><p className="pt-1.5 text-xs font-semibold text-brand-navy">Image Studio</p>{children}</div></div>
}
