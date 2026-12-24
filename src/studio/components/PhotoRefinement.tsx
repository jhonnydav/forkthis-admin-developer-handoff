import { useEffect, useRef, useState } from 'react'
import { API_BASE, type SessionAsset } from '../types'

type EditMessage = { id:string; instruction:string; status:'pending'|'done'|'failed'; error?:string }
const quiet='rounded-lg border border-border-default bg-white px-3 py-2 text-sm font-semibold text-brand-navy disabled:opacity-45'
const primary='rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-45'

export function PhotoCanvas({asset,candidates,busy,onSwitch,onBack,onCancel,onApply}:{
  asset:SessionAsset;candidates:SessionAsset[];busy:boolean;onSwitch:(item:SessionAsset)=>void;onBack:()=>void;onCancel:()=>void;onApply:()=>void
}){
  const [alternatives,setAlternatives]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{heading.current?.focus({preventScroll:true})},[])
  return <section aria-label="Selected candidate" className="space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-accent-ink">Photo workspace</p><h3 ref={heading} tabIndex={-1} className="text-lg font-bold text-brand-navy">Selected Image</h3></div><span className="rounded-full bg-background-warm px-2.5 py-1 text-xs font-semibold">Not applied to card</span></div>
    <div className="grid min-h-44 place-items-center overflow-hidden rounded-xl border border-border-default bg-[#CDCDCD]"><img alt={asset.item_name+' · selected candidate'} src={API_BASE+asset.image_url} className="max-h-[min(42dvh,26rem)] w-full object-contain"/></div>
    <div className="flex flex-wrap gap-2">{candidates.length>1&&<button type="button" disabled={busy} className={quiet} aria-expanded={alternatives} onClick={()=>setAlternatives(v=>!v)}>{alternatives?'Hide alternatives':'Compare alternatives'} ({candidates.length})</button>}<button type="button" disabled={busy} className={quiet} onClick={onBack}>Back to Candidates</button></div>
    {alternatives&&<div aria-label="Candidate thumbnails" className="flex max-w-full gap-2 overflow-auto p-1">{candidates.map((c,i)=><button type="button" key={c.id} aria-label={'Choose candidate '+(i+1)} aria-pressed={c.id===asset.id} disabled={busy} onClick={()=>onSwitch(c)} className="w-16 shrink-0 rounded-lg border p-1 text-xs font-bold aria-pressed:ring-2 aria-pressed:ring-primary"><img src={API_BASE+c.image_url} alt="" className="h-12 w-full rounded-md object-cover"/>{i+1}</button>)}</div>}
    <div className="flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy} onClick={onApply}>Use Image</button><button type="button" className={quiet} disabled={busy} onClick={onCancel}>Cancel Selection</button></div>
    <p className="text-xs text-text-secondary">Use Image applies this candidate to the draft. Cancel keeps the previously attached photo.</p>
  </section>
}

export function PhotoChat({asset,busy,history,canUndo,error,onSend,onUndo,onSave}:{
  asset:SessionAsset;busy:boolean;history:EditMessage[];canUndo:boolean;error?:string|null;onSend:(value:string)=>Promise<void>;onUndo:()=>void;onSave:()=>void
}){
  const [message,setMessage]=useState(''),[showSettings,setShowSettings]=useState(false)
  const input=useRef<HTMLTextAreaElement>(null)
  const log=useRef<HTMLDivElement>(null)
  useEffect(()=>{ if(log.current)log.current.scrollTop=log.current.scrollHeight },[history.length,busy])
  const send=async()=>{if(!message.trim()||busy)return;const value=message;setMessage('');await onSend(value);input.current?.focus({preventScroll:true})}
  return <section aria-label="Photo refinement chat" className="flex max-h-[min(78dvh,48rem)] min-h-80 flex-col overflow-hidden rounded-xl border border-border-default bg-white shadow-sm">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-divider p-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-accent-ink">Image Studio</p><h3 className="text-lg font-bold text-brand-navy">Refine Photo</h3></div><button type="button" aria-expanded={showSettings} className={quiet} onClick={()=>setShowSettings(v=>!v)}>Settings</button></header>
    {showSettings&&<div className="border-b border-border-divider px-4 py-3 text-xs"><p><b>Image settings</b> · {asset.metadata.aspect_ratio} · {asset.metadata.camera_angle==='overhead_90deg'?'Overhead':'Side view'}</p><p className="mt-1 text-text-secondary">Packaging, camera angle and background stay fixed for consistent restaurant images.</p><div className="mt-2 flex flex-wrap gap-2">{['Softer lighting','Tighter crop','More breathing room'].map(v=><button type="button" key={v} disabled={busy} className={quiet} onClick={()=>{setMessage(v);input.current?.focus()}}>{v}</button>)}</div></div>}
    <div role="log" aria-label="Refinement history" aria-live="polite" ref={log} className="min-h-24 flex-1 space-y-3 overflow-y-auto p-4 text-sm">
      {!history.length&&<p className="rounded-lg bg-background-warm p-3 text-text-secondary">What would you like to change about this image? Try “soften the shadow.”</p>}
      {history.map(m=><div key={m.id} className="space-y-1"><p className="ml-3 rounded-lg bg-primary-soft px-3 py-2 text-brand-navy">{m.instruction}</p><p className="text-xs text-text-secondary">{m.status==='failed'?(m.error||'Refinement could not be applied.'):m.status==='pending'?'Preparing sample…':'Sample variation ready.'}</p></div>)}
      {error&&<p role="alert" className="text-accent-ink">{error}</p>}
    </div>
    <form className="space-y-2 border-t border-border-divider p-3" onSubmit={e=>{e.preventDefault();void send()}}>
      <label className="block text-xs font-bold text-brand-navy">Message<textarea aria-label="Message to refine photo" ref={input} value={message} rows={2} maxLength={800} className="mt-1 w-full resize-y rounded-lg border border-border-strong px-3 py-2 text-sm" placeholder="Describe an adjustment…" onChange={e=>setMessage(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/></label>
      <div className="flex flex-wrap items-center gap-2"><button type="submit" className={primary} disabled={busy||!message.trim()}>{busy?'Refining…':'Send'}</button>{canUndo&&<button type="button" className={quiet} disabled={busy} onClick={onUndo}>Restore Previous</button>}</div>
      <details className="text-xs"><summary className="cursor-pointer font-semibold">More actions</summary><div className="mt-2 flex flex-wrap gap-2"><a href={API_BASE+asset.image_url} download={asset.filename} className={quiet}>Download</a><button type="button" className={quiet} disabled={busy} onClick={onSave}>Save to Library</button></div></details>
    </form>
  </section>
}
