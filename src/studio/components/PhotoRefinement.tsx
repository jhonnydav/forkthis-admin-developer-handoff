import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { FoodArtwork } from "@/components/FoodArtwork";
import { Button, buttonClass, IconButton } from "@/components/ui/Button"
import { Textarea } from "@/components/ui/Field"
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, CaretDown, SlidersHorizontal, ArrowCounterClockwise, DotsThree, Sparkle, X, DownloadSimple, Check } from '@/theme/AdminGlyphs'
import { motion, useReducedMotion } from 'framer-motion'
import { STUDIO_DEMO } from '@/studio/demoApi'
import { API_BASE, type SessionAsset } from '../types'

type EditMessage = { id:string; instruction:string; status:'pending'|'done'|'failed'; imageUrl?:string; error?:string }
const suggestions = ['Brighter','More space','Softer colors']
const options = ['Softer lighting','Tighter crop','More breathing room']

export function PhotoCanvas({asset,candidates,busy,onSwitch,onBack,onCancel,onApply}:{
  asset:SessionAsset;candidates:SessionAsset[];busy:boolean;onSwitch:(item:SessionAsset)=>void;onBack:()=>void;onCancel:()=>void;onApply:()=>void
}){
  const [alternatives,setAlternatives]=useState(false),[expanded,setExpanded]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  const actions=useRef<HTMLDivElement>(null)
  const reduced=useReducedMotion()
  useEffect(()=>{heading.current?.focus({preventScroll:true});const box=actions.current?.getBoundingClientRect();if(box && (box.top<0||box.bottom>window.innerHeight))actions.current?.scrollIntoView?.({block:'nearest',behavior:'instant'})},[])
  return <section aria-label="Selected candidate" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 ref={heading} tabIndex={-1} className="text-[16px] font-semibold text-brand-navy">Selected Image</h3>
      <span className="rounded-full bg-background-warm px-2.5 py-1 text-[11px] font-semibold text-text-secondary">Not applied to card</span>
    </div>
    <div ref={actions} className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border-default bg-white p-2 shadow-sm"><Button variant="primary" disabled={busy} onClick={onApply}>Use Image</Button><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel Selection</Button><a aria-label="Download image" title="Download image" href={API_BASE+asset.image_url} download={asset.filename} className={buttonClass({variant:'secondary',className:'size-9 min-h-9 px-0'})}><DownloadSimple size={16}/></a></div>
    <Button variant="plain" className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border-default p-2 text-left lg:hidden" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><FoodArtwork alt="" src={API_BASE+asset.image_url} className="size-12 shrink-0 rounded-lg"/><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-brand-navy">{asset.item_name}</span><span className="text-xs text-text-secondary">{expanded?'Hide photo':'Expand photo'}</span></span><CaretDown className={expanded?'rotate-180':''} size={16}/></Button>
    <div className={(expanded?'grid':'hidden lg:grid')+' min-h-28 place-items-center overflow-hidden rounded-xl border border-border-default bg-[#F7F7F7]'}><motion.img key={asset.id} initial={reduced?false:{opacity:.4}} animate={{opacity:1}} transition={{duration:reduced?0:.18}} alt={asset.item_name+' · selected candidate'} src={API_BASE+asset.image_url} className={foodArtworkClass(API_BASE+asset.image_url,"max-h-[min(30dvh,17rem)] w-full")}/></div>
    <div className="hidden min-w-0 text-[13px] font-semibold text-brand-navy lg:block">{asset.item_name}</div>
    <div className="flex flex-wrap gap-2">{candidates.length>1&&<Button variant="secondary" size="sm" disabled={busy} aria-expanded={alternatives} onClick={()=>setAlternatives(v=>!v)}>{alternatives?'Hide alternatives':'Compare alternatives'} ({candidates.length})</Button>}<Button variant="ghost" size="sm" disabled={busy} onClick={onBack}>Back to Candidates</Button></div>
    {alternatives&&<div aria-label="Candidate thumbnails" className="flex max-w-full gap-2 overflow-auto p-1">{candidates.map((c,i)=><Button variant="plain" key={c.id} aria-label={'Choose candidate '+(i+1)} aria-pressed={c.id===asset.id} disabled={busy} onClick={()=>onSwitch(c)} className="relative w-16 shrink-0 rounded-lg border border-border-default p-1 text-xs font-semibold aria-pressed:border-primary aria-pressed:bg-primary-soft"><FoodArtwork src={API_BASE+c.image_url} alt="" className="h-12 w-full rounded-md"/>{i+1}{c.id===asset.id&&<span className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-on-primary"><Check size={12}/></span>}</Button>)}</div>}
    <p className="text-xs text-text-secondary">Use Image replaces the draft photo. Cancel keeps the previous photo.</p>
  </section>
}

function AssistantBubble({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'error' }) {
  return <div className="flex min-w-0 items-start gap-2.5" data-speaker="assistant">
    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Sparkle size={16} aria-hidden="true"/></span>
    <div className="min-w-0 max-w-[calc(100%-2.625rem)] space-y-1">
      <div className="text-[11px] font-semibold text-text-secondary">Studio assistant</div>
      <div className={'w-fit max-w-full break-words rounded-2xl rounded-tl-md border p-3 text-[13px] leading-relaxed '+(tone==='error'?'border-accent-ink/25 bg-accent-soft text-brand-navy':'border-border-default bg-white text-brand-navy')}>{children}</div>
    </div>
  </div>
}
function UserBubble({ message }: { message:string }) {
  return <div data-speaker="user" className="ml-auto w-fit max-w-[90%] space-y-1 text-right">
    <div className="text-[11px] font-semibold text-text-secondary">You</div>
    <p className="whitespace-pre-wrap break-words rounded-2xl rounded-tr-md bg-primary-soft px-3.5 py-2.5 text-left text-[13px] leading-relaxed text-brand-navy">{message}</p>
  </div>
}
function resultSrc(value?: string) {
  if (!value) return undefined
  try {
    const base = new URL(API_BASE.replace(/\/$/,'')+'/',window.location.origin)
    const result = new URL(value,window.location.origin)
    return result.origin===base.origin && result.pathname.startsWith(base.pathname) ? result.href : undefined
  } catch { return undefined }
}

export function PhotoChat({asset,busy,history,canUndo,error,onSend,onUndo,onSave,embedded=false}:{
  asset:SessionAsset;busy:boolean;history:EditMessage[];canUndo:boolean;error?:string|null;embedded?:boolean;onSend:(value:string)=>Promise<void>;onUndo:()=>void;onSave:()=>void
}){
  const [message,setMessage]=useState(''),[showSettings,setShowSettings]=useState(false)
  const input=useRef<HTMLTextAreaElement>(null),log=useRef<HTMLDivElement>(null),settings=useRef<HTMLButtonElement>(null),composer=useRef<HTMLFormElement>(null),sending=useRef(false)
  useEffect(()=>{ if(log.current)log.current.scrollTop=log.current.scrollHeight },[history.length,busy,error])
  useEffect(()=>{const el=input.current;if(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,110)+'px'}},[message])
  useEffect(()=>{if(!showSettings)return;const close=(e:PointerEvent)=>{if(!composer.current?.contains(e.target as Node))setShowSettings(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[showSettings])
  const send=async()=>{if(!message.trim()||busy||sending.current)return;const value=message;setMessage('');setShowSettings(false);sending.current=true;try{await onSend(value)}catch{setMessage(value)}finally{sending.current=false;input.current?.focus({preventScroll:true})}}
  const shortcut=(value:string)=>{setMessage(value);setShowSettings(false);input.current?.focus()}
  const chips = (values:string[]) => values.map(v=><Button variant="secondary" size="sm" key={v} disabled={busy} onClick={()=>shortcut(v)} className="min-h-8 whitespace-nowrap border-border-default bg-white">{v}</Button>)
  const historyHasLatestError = Boolean(error && history.some(m=>m.status==='failed' && m.error===error))
  return <section aria-label="Photo refinement chat" className={"flex h-[min(66dvh,46rem)] min-h-[23rem] min-w-0 flex-col overflow-hidden bg-white "+(embedded?"lg:h-[min(70dvh,42rem)]":"rounded-2xl border border-border-default lg:h-[min(78dvh,50rem)]")}>
    <header className="flex shrink-0 items-center gap-3 border-b border-border-divider px-4 py-3">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Sparkle size={20}/></span>
      <div className="min-w-0 flex-1"><h3 className="text-[16px] font-semibold text-brand-navy">Refine Photo</h3><p className="text-[11px] text-text-secondary">{STUDIO_DEMO?'Preview variations · no live generation':'Image Studio · selected photo'}</p></div>
      <details className="relative shrink-0 text-xs"><summary className="grid size-9 list-none cursor-pointer place-items-center rounded-full hover:bg-background-warm" title="More actions"><DotsThree size={22} weight="bold"/><span className="sr-only">More actions</span></summary><div className="absolute right-0 top-full z-30 grid w-40 gap-1 rounded-xl border border-border-default bg-white p-2 shadow-lg"><a href={API_BASE+asset.image_url} download={asset.filename} className={buttonClass({variant:'ghost',size:'sm',className:'justify-start'})}><DownloadSimple size={16}/>Download</a><Button variant="ghost" size="sm" className="justify-start" disabled={busy} onClick={onSave}>Save to Library</Button></div></details>
    </header>
    <div role="log" aria-label="Refinement history" aria-live="polite" ref={log} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-background-warm/45 px-3.5 py-5 sm:px-5">
      <AssistantBubble>
        <p>What would you like to change about this image?</p>
        <p className="mt-1 text-[12px] text-text-secondary">Adjust the lighting, framing or colors. The selected image stays a draft until you choose Use Image.</p>
        {!history.length&&<div className="mt-3 flex flex-wrap gap-1.5" aria-label="Suggested adjustments">{chips(suggestions)}</div>}
      </AssistantBubble>
      {history.map((m,index)=>{
        const src=m.status==='done'?resultSrc(m.imageUrl):undefined
        return <div key={m.id} className="space-y-3">
          <UserBubble message={m.instruction}/>
          <AssistantBubble tone={m.status==='failed'?'error':'default'}>
            <p className="font-semibold">{m.status==='failed'?(m.error||'Refinement could not be applied.'):m.status==='pending'?(STUDIO_DEMO?'Preparing preview…':'Preparing your edit…'):(STUDIO_DEMO?'Preview ready.':'Updated image ready.')}</p>
            {m.status==='pending'&&<div className="mt-2 flex items-center gap-1.5 text-[11px] text-text-secondary"><span className="ui-spinner motion-reduce:animate-none" aria-hidden/>Working on your request</div>}
            {m.status==='done'&&<>{src&&<div className="mt-2 overflow-hidden rounded-xl border border-border-default bg-[#F7F7F7]"><img src={src} alt="Result of this refinement" className={foodArtworkClass(src,"max-h-24 w-auto max-w-full")} loading="lazy"/></div>}<p className="mt-1.5 text-[12px] text-text-secondary">{'Review the selected photo before applying it.'}</p>{index===history.length-1&&<div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Suggested adjustments">{chips(suggestions)}</div>}</>}
            {m.status==='failed'&&<Button variant="secondary" size="sm" disabled={busy} className="mt-2 bg-white" onClick={()=>shortcut(m.instruction)}>Try again</Button>}
          </AssistantBubble>
        </div>
      })}
      {error&&!historyHasLatestError&&<p role="alert" className="break-words rounded-xl border border-accent-ink/25 bg-accent-soft p-3 text-[13px] text-accent-ink">{error}</p>}
    </div>
    <form ref={composer} className="relative shrink-0 border-t border-border-divider bg-white px-3.5 py-3 sm:px-4" onSubmit={e=>{e.preventDefault();void send()}} onKeyDown={e=>{if(e.key==='Escape'&&showSettings){e.preventDefault();e.stopPropagation();setShowSettings(false);settings.current?.focus()}}}>
      {showSettings&&<div role="region" aria-label="Refinement settings" className="absolute bottom-full left-3 right-3 z-30 mb-2 max-h-[34dvh] overflow-y-auto rounded-xl border border-border-default bg-white p-3 text-xs shadow-lg sm:left-auto sm:w-72 sm:right-4">
        <div className="flex items-start justify-between gap-2"><h4 className="text-[13px] font-semibold text-brand-navy">Image settings</h4><IconButton variant="ghost" size="sm" label="Close settings" onClick={()=>{setShowSettings(false);settings.current?.focus()}}><X size={16}/></IconButton></div><p className="text-text-secondary">{asset.metadata.aspect_ratio} · {asset.metadata.camera_angle==='overhead_90deg'?'Overhead':'Side view'}</p><p className="mt-1 text-text-secondary">Packaging, angle and background stay fixed for consistent restaurant images.</p><div className="mt-2 flex flex-wrap gap-1.5">{chips(options)}</div></div>}
      <div className="ui-composer-surface border border-border-default bg-white px-2.5 pb-2 pt-2">
        <div className="flex items-end gap-2"><label className="sr-only" htmlFor="photo-refinement-message">Message to refine photo</label><Textarea unstyled id="photo-refinement-message" ref={input} value={message} rows={1} maxLength={800} className="min-h-[40px] min-w-0 flex-1 resize-none rounded-lg bg-transparent px-2 py-2 text-[13px] placeholder:text-text-tertiary" placeholder="Describe an adjustment…" onChange={e=>setMessage(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!e.repeat){e.preventDefault();void send()}}}/><Button type="submit" className="h-10 shrink-0 gap-1.5 whitespace-nowrap" aria-label="Send" disabled={busy||!message.trim()} loading={busy}>{!busy&&<>Send <ArrowUp size={15} weight="bold" aria-hidden="true"/></>}</Button></div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border-divider pt-2">
          <span className="min-w-0 flex-1 text-[11px] text-text-secondary">Adjust the selected photo</span>
          <div className="flex shrink-0 items-center gap-1">{canUndo&&<IconButton variant="ghost" size="sm" label="Restore Previous" title="Restore previous image" disabled={busy} onClick={onUndo}><ArrowCounterClockwise size={17} aria-hidden="true"/></IconButton>}<IconButton ref={settings} variant="ghost" size="sm" label="Settings" title="Image settings" aria-expanded={showSettings} onClick={()=>setShowSettings(v=>!v)}><SlidersHorizontal size={19} aria-hidden="true"/></IconButton></div>
        </div>
      </div>
    </form>
  </section>
}
