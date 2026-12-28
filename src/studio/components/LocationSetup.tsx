import { Select, Input, Textarea } from "@/components/ui/Field";
import { Button, LiveMessage } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import "./LocationSetup.css";
import { X } from "@/theme/AdminGlyphs";
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Sparkle, ArrowRight, ArrowUp, PencilSimple, Camera, Check, Storefront, UploadSimple } from '@/theme/AdminGlyphs'
import { ANGLE_BY_FOOD } from '../promptSystem/buildPrompt'
import { restaurantResearchPrompt, restaurantStylePrompt, reusableRestaurantStyle } from "../promptSystem/restaurantHandoff";
import { inferFoodType, nameKey, saveReviewedRestaurant } from '../promptSystem/restaurantStore'
import { getRestaurantSetup, saveRestaurantSetup } from "../promptSystem/restaurantSetups";
import { prepareCardPhoto } from '../cardPhoto'

export type LocationBrief = {
  name: string; branch: string; dish: string; foodType: string; packaging: string; evidence: string;
  references: { name: string; src: string; id?:string }[]; researchPrompt?: string; researchMode?: "demo" | "editor"
}
export const emptyLocation = (): LocationBrief => ({ name:'', branch:'', dish:'', foodType:'', packaging:'', evidence:'', references:[] })
const action = 'min-h-11 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50'
export function locationProblem(v: LocationBrief, options: string[]): string {
  if (!v.name.trim() || !nameKey(v.name)) return 'Enter a restaurant name.'
  if (options.some(x => nameKey(x) === nameKey(v.name))) return 'This restaurant already exists. Select it from Location instead.'
  if (!v.dish.trim()) return 'Which dish is shown in this reference?'
  if (!Object.hasOwn(ANGLE_BY_FOOD, v.foodType)) return 'Choose a food type so the camera angle is defined.'
  if (!v.packaging.trim()) return 'What container shape and material can you verify?'
  if (!v.references.length && !v.evidence.trim()) return 'Add a reference image or say where you verified the packaging.'
  return ''
}
const mockPackaging: Record<string,string> = {
  burger:'Plain kraft takeaway box, open with a clean paper liner',sandwich:'Plain greaseproof wrapper, folded back around the sandwich',sub:'Plain white butcher paper, opened around the sub',wrap:'Plain unmarked greaseproof wrap, folded back without cutting the food',shawarma:'Plain unmarked greaseproof wrap, folded back at the open end',gyro:'Plain paper wrap, folded back around the main',burrito:'Plain white foil-free paper wrapper, folded back',taco:'Plain paper-lined cradle for the taco',hotdog:'Plain unmarked paper cradle',fries:'Plain paperboard carton',drink:'Plain clear cup with lid',shake:'Plain clear cup with domed lid',bucket:'Plain paper bucket',bowl:'Shallow unmarked fibre bowl, with the lid removed',plate:'Plain white serving plate',salad:'Plain takeaway salad bowl, open',soup:'Plain lidded paper soup bowl, shown open',nachos:'Plain lined paperboard tray',pizza:'Plain open corrugated pizza box',nuggets:'Open plain kraft tray with a paper liner',tenders:'Open plain paperboard tray',chicken:'Open plain fibre tray with paper liner',wings:'Plain paper-lined takeaway tray',sides:'Plain individual side vessel outside the main packaging',dessert:'Plain neutral dessert cup',breakfast:'Plain unprinted paper wrapper, opened around the main',
}
const classify = (dish:string) => {const main=dish.split(/\s+(?:with (?:a )?side (?:of )?|served with |plus |and (?:a )?side (?:of )?)/i)[0];return inferFoodType(main,'overhead') ?? inferFoodType(main,'horizontal')}
type LocationSetupProps={draft:LocationBrief;onChange:(v:LocationBrief)=>void;onUse:(brief:LocationBrief)=>void;onUseExisting?:(name:string,brief?:LocationBrief,created?:boolean)=>void;onCancel:()=>void;options:string[];modal?:boolean}
const neutralEvidence='Editor accepted a neutral packaging suggestion in the local demo. No live restaurant research or photo analysis was performed.'
const demoRestaurant='Juniper & Grain Kitchen'
const demoDish='Lemon herb chicken bowl'
const draftPresentation='Naturally arranged main dish with clearly visible ingredients; keep separate sides and sauces outside the main container.'
const researchStages=['Prepare example menu context','Compare serving and packaging patterns','Assemble an editable profile']
const simulatedResearchNote='Simulated local research. No live restaurant research, retrieval or photo analysis was performed.'
function researchPackagingOptions(type:string): {label:string;value:string;note:string}[]{
  const base=mockPackaging[type]||'Plain neutral serving container'
  if(type==='bowl'||type==='salad')return [
    {label:'Kraft fibre bowl',value:'Shallow unmarked kraft fibre bowl, rounded rim, lid removed',note:'Warm natural material · recommended example'},
    {label:'White fibre bowl',value:'Shallow unmarked white fibre bowl, rounded rim, lid removed',note:'Clean neutral alternative'},
  ]
  return [
    {label:'Neutral takeaway',value:base,note:'Suggested for this food type'},
    {label:'Neutral dine-in',value:'Plain unmarked ivory serving plate, appropriate shape for the main dish',note:'Alternative presentation, not a verified container'},
  ]
}
const validType=(type:string)=>Object.hasOwn(ANGLE_BY_FOOD,type)
const typeLabel=(type:string)=>type.charAt(0).toUpperCase()+type.slice(1)
type BriefPatch = Partial<LocationBrief>

function mergeBrief(current:LocationBrief,patch:BriefPatch):LocationBrief {
  const next={...current,...patch}
  const nameChanged=!!current.name.trim()&&nameKey(next.name)!==nameKey(current.name)
  const branchChanged=!!current.branch.trim()&&next.branch.trim().toLowerCase()!==current.branch.trim().toLowerCase()
  const dishChanged=!!current.dish.trim()&&next.dish.trim().toLowerCase()!==current.dish.trim().toLowerCase()
  if(patch.dish!==undefined && patch.dish!==current.dish && patch.foodType===undefined)next.foodType=classify(next.dish)||''
  const typeChanged=!!current.foodType&&next.foodType!==current.foodType
  if(nameChanged||branchChanged||dishChanged||typeChanged){
    if(patch.packaging===undefined)next.packaging=''
    if(patch.evidence===undefined)next.evidence=''
    if(patch.references===undefined)next.references=[]
    if(patch.researchMode===undefined)next.researchMode=undefined
  }
  if(patch.packaging!==undefined && patch.packaging!==current.packaging && patch.evidence===undefined){
    next.evidence=''
    next.researchMode=undefined
  }
  if((patch.packaging!==undefined||patch.evidence!==undefined)&&patch.researchMode===undefined)next.researchMode='editor'
  if(next.evidence===neutralEvidence&&next.researchMode!=='demo')next.evidence=''
  next.researchPrompt=undefined
  return next
}

type ReplyField = 'name'|'branch'|'dish'|'packaging'|'evidence'
const replyLabels:Record<ReplyField,string>={name:'Restaurant name',branch:'Branch or area',dish:'Reference dish',packaging:'Observed packaging',evidence:'Evidence or source note'}
const replyLimits:Record<ReplyField,number>={name:120,branch:120,dish:120,packaging:390,evidence:480}
function AssistantTurn({children,wide=false}:{children:ReactNode;wide?:boolean}){
  return <div className="restaurant-turn restaurant-turn-assistant flex min-w-0 items-start gap-2.5">
    <span className="restaurant-turn-avatar grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink"><Sparkle size={18} aria-hidden/></span>
    <div className={`min-w-0 max-w-[calc(100%-2.875rem)] space-y-1.5 ${wide?'flex-1':''}`}>
      <p className="text-[11px] font-semibold text-text-secondary">Studio Assistant</p>
      <div className={`restaurant-assistant-bubble max-w-full break-words rounded-2xl rounded-tl-md border border-border-default bg-surface-card px-4 py-3.5 text-sm leading-relaxed text-brand-navy ${wide?'w-full restaurant-assistant-rich':'w-fit'}`}>{children}</div>
    </div>
  </div>
}
function UserTurn({children,onEdit,label}:{children:ReactNode;onEdit?:()=>void;label?:string}){
  return <div className="restaurant-turn restaurant-turn-user ml-auto w-fit max-w-[88%] space-y-1.5 text-right">
    <p className="text-[11px] font-semibold text-text-secondary">You</p>
    {onEdit ? <button type="button" onClick={onEdit} aria-label={`Edit answer: ${label}`} className="restaurant-user-bubble flex min-h-11 w-full items-start gap-3 whitespace-pre-wrap break-words rounded-2xl rounded-tr-md px-4 py-3 text-left text-sm leading-relaxed">
      <span className="min-w-0 flex-1">{children}</span><PencilSimple size={15} className="mt-0.5 shrink-0" aria-hidden/>
    </button> : <p className="restaurant-user-bubble whitespace-pre-wrap break-words rounded-2xl rounded-tr-md px-4 py-3 text-left text-sm leading-relaxed">{children}</p>}
  </div>
}

export function LocationSetupDialog(props:LocationSetupProps){return <Dialog aria-label="Add New Restaurant" onDismiss={props.onCancel} className="restaurant-chat-drawer"><LocationSetup {...props} modal/></Dialog>}
export function LocationSetup({draft,onChange,onUse,onUseExisting,onCancel,options,modal=false}:LocationSetupProps){
  const id=useId(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[reply,setReply]=useState(''),[editField,setEditField]=useState<ReplyField|null>(null),[editType,setEditType]=useState(false),[mobileProfileOpen,setProfileOpen]=useState(false)
  const [openBrief,setOpenBrief]=useState(()=>modal&&draft.name.trim()?[`Restaurant: ${draft.name}`,draft.branch.trim()&&`Location: ${draft.branch}`,draft.dish.trim()&&`Dish: ${draft.dish}`,draft.packaging.trim()&&`Packaging: ${draft.packaging}`].filter(Boolean).join('\n'):''),[briefSubmitted,setBriefSubmitted]=useState(false),[manualMode,setManualMode]=useState(!modal&&!!draft.name.trim()),[profileExpanded,setProfileExpanded]=useState(false)
  const [linkOpen,setLinkOpen]=useState(false),[briefLink,setBriefLink]=useState('')
  const [researchPhase,setResearchPhase]=useState(0),[researchChoice,setResearchChoice]=useState<string|null>(null),[presentation,setPresentation]=useState(draftPresentation)
  const researchBefore=useRef<LocationBrief|null>(null)
  const researchActive=researchPhase>0, researchDraft=researchPhase===4
  const [wideProfile,setWideProfile]=useState(()=>Boolean(window.matchMedia?.('(min-width: 1024px)').matches))
  useEffect(()=>{
    const query=window.matchMedia?.('(min-width: 1024px)')
    if(!query)return
    const update=()=>setWideProfile(query.matches)
    update()
    query.addEventListener?.('change',update)
    return()=>query.removeEventListener?.('change',update)
  },[])
  const profileOpen=wideProfile||mobileProfileOpen
  const briefing=!manualMode&&!researchPhase
  const initialWelcome=briefing&&!briefSubmitted
  const foodTypeRef=useRef<HTMLDivElement>(null),footerAction=useRef<HTMLButtonElement>(null),fileRef=useRef<HTMLInputElement>(null),composer=useRef<HTMLTextAreaElement>(null),chatEnd=useRef<HTMLDivElement>(null)
  const draftRef=useRef(draft);draftRef.current=draft;const alive=useRef(true)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  const initialized=useRef(false)
  useEffect(()=>{
    if(initialized.current)return
    initialized.current=true
    const initial=draftRef.current
    const inferred=initial.dish.trim()&&!initial.foodType?classify(initial.dish):undefined
    if(inferred)onChange({...initial,foodType:inferred})
  },[onChange])
  const duplicate=[...options,...(getRestaurantSetup(draft.name)?[getRestaurantSetup(draft.name)!.name]:[])].find(name=>nameKey(name)===nameKey(draft.name)&&nameKey(name)!=='')
  const hasName=!!draft.name.trim()&&!!nameKey(draft.name)
  const ready=hasName&&!duplicate&&!locationProblem(draft,options)
  const suggested=validType(draft.foodType)?mockPackaging[draft.foodType]||'Plain neutral serving container':''
  const quickTypes=Array.from(new Set(['bowl','burger','wrap','sandwich','salad','plate',draft.foodType].filter(Boolean))).slice(0,7)
  const apply=(next:LocationBrief)=>{draftRef.current=next;onChange(next);setError('')}
  const update=(patch:BriefPatch)=>apply(mergeBrief(draftRef.current,patch))
  const researchOptions=researchPackagingOptions(draft.foodType)
  function scrollInConversation(selector:string){
    const target=document.querySelector<HTMLElement>(selector)
    const lane=target?.closest<HTMLElement>('.restaurant-chat-transcript')
    if(target&&lane)lane.scrollTop+=target.getBoundingClientRect().top-lane.getBoundingClientRect().top-12
  }
  function submitBrief(){
    if(!openBrief.trim()&&!draftRef.current.references.length)return
    const raw=openBrief.trim()
    const field=(labels:string)=>raw.match(new RegExp('(?:^|\\n)\\s*(?:'+labels+')\\s*:\\s*([^\\n]+)','i'))?.[1]?.trim()||''
    const name=field('restaurant|restaurant name|name')
    const branch=field('location|branch|area')
    const dish=field('dish|food|menu item')
    const packaging=field('packaging|container')
    apply({...draftRef.current,...(name?{name:name.slice(0,120)}:{}),...(branch?{branch:branch.slice(0,120)}:{}),...(dish?{dish:dish.slice(0,120),foodType:classify(dish)||''}:{}),...(packaging?{packaging:packaging.slice(0,180)}:{})})
    setBriefSubmitted(true);setLinkOpen(false);requestAnimationFrame(()=>scrollInConversation('.restaurant-brief-clarification'))
  }
  function addBriefLink(){
    const value=briefLink.trim()
    if(!value)return
    try{const parsed=new URL(value);if(!['http:','https:'].includes(parsed.protocol))throw new Error()}catch{setError('Enter an http or https website or menu URL.');return}
    const next=[openBrief.trim(), 'Website: '+value].filter(Boolean).join('\n')
    if(next.length>1000){setError('Please shorten the brief to add this link.');return}
    setOpenBrief(next);setBriefLink('');setLinkOpen(false);setError('')
  }
  function loadExample(){
    if(hasName)return
    const exampleDish=draftRef.current.dish.trim()||demoDish
    apply({...draftRef.current,name:demoRestaurant,branch:'Example neighbourhood',dish:exampleDish,foodType:classify(exampleDish)||'bowl'})
    setOpenBrief('Restaurant: Juniper & Grain Kitchen\nLocation: Example neighbourhood\nDish: '+exampleDish);setBriefSubmitted(true);setLinkOpen(false);setReply('');setEditField(null);requestAnimationFrame(()=>scrollInConversation('.restaurant-brief-clarification'))
  }
  function beginResearch(){
    if(!hasName||duplicate||busy||researchActive)return
    const base=draftRef.current
    researchBefore.current={...base}
    const dish=base.dish.trim()||(base.name===demoRestaurant?demoDish:'')
    const foodType=validType(base.foodType)?base.foodType:classify(dish)||'bowl'
    apply({...base,dish,foodType,packaging:base.packaging?base.packaging+'. Presentation: '+draftPresentation:'',evidence:base.packaging?simulatedResearchNote+' Editor-provided packaging: '+base.packaging+'.':'' ,researchMode:'demo',researchPrompt:undefined})
    setPresentation(draftPresentation);setResearchChoice(base.packaging.trim()||null);setEditField(null);setReply('');setResearchPhase(1);requestAnimationFrame(()=>scrollInConversation('.restaurant-research-title'))
  }
  useEffect(()=>{
    if(researchPhase<1||researchPhase>=4)return
    const timeout=window.setTimeout(()=>setResearchPhase(phase=>Math.min(4,phase+1)),420)
    return()=>window.clearTimeout(timeout)
  },[researchPhase])
  function abandonResearch(){
    const prior=researchBefore.current
    if(prior)apply(prior)
    researchBefore.current=null;setResearchPhase(0);setResearchChoice(null);setError('')
  }
  function researchBrief(patch:Partial<LocationBrief>,packaging:string|null=researchChoice,foodPresentation:string=presentation){
    const current={...draftRef.current,...patch}
    const selected=packaging?.trim()||''
    const description=foodPresentation.trim()
    const packagingWithPresentation=selected&&description?`${selected}. Presentation: ${description}`:selected
    apply({...current,packaging:packagingWithPresentation,evidence:selected&&description?`${simulatedResearchNote} Editor-approved packaging: ${selected}. Presentation: ${description}. ${openBrief.trim()? 'Editor brief: '+openBrief.trim().slice(0,240):''} ${current.references.length?'Editor supplied '+current.references.length+' local reference image(s); not analyzed.':''}`:'',researchMode:'demo',researchPrompt:undefined})
  }
  function chooseResearchPackage(value:string,showReview=false){setResearchChoice(value);researchBrief({},value);if(showReview)requestAnimationFrame(()=>scrollInConversation('.restaurant-final-review'))}
  function editResearchDish(dish:string){
    const type=classify(dish)||draftRef.current.foodType||'bowl'
    const changed=type!==draftRef.current.foodType
    if(changed)setResearchChoice(null)
    researchBrief({dish,foodType:type},changed?null:researchChoice)
  }
  function editResearchType(foodType:string){
    if(foodType!==draftRef.current.foodType){setResearchChoice(null);researchBrief({foodType},null)}
  }
  function editPresentation(value:string){setPresentation(value);researchBrief({},researchChoice,value)}
  function leaveResearchForManual(){setManualMode(true);setResearchPhase(0);setResearchChoice(null);researchBefore.current=null}
  function focusResearchField(field:string){setProfileOpen(false);requestAnimationFrame(()=>document.getElementById(id+field)?.focus())}
  const missingField:ReplyField|null=!hasName?'name':duplicate?null:!draft.dish.trim()?'dish':!validType(draft.foodType)?null:!draft.packaging.trim()?'packaging':!draft.evidence.trim()&&!draft.references.length?'evidence':null
  const activeField=editField??missingField
  const scrollChat=()=>requestAnimationFrame(()=>chatEnd.current?.scrollIntoView?.({block:'end',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}))
  useEffect(()=>{if(!manualMode)return;const frame=requestAnimationFrame(()=>chatEnd.current?.scrollIntoView?.({block:'end',behavior:'auto'}));return()=>cancelAnimationFrame(frame)},[])
  const focusNext=()=>requestAnimationFrame(()=>{
    if(composer.current&&!composer.current.disabled)composer.current.focus({preventScroll:true})
    else if(draftRef.current.dish&&!validType(draftRef.current.foodType))foodTypeRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    else if(footerAction.current&&!footerAction.current.disabled)footerAction.current.focus({preventScroll:true})
  })
  function editAnswer(field:ReplyField){if(researchActive)leaveResearchForManual();setManualMode(true);setProfileOpen(false);setEditField(field);setReply(draftRef.current[field]);setError('');requestAnimationFrame(()=>composer.current?.focus({preventScroll:true}));scrollChat()}
  function sendReply(){
    if(!activeField||busy)return
    const value=reply.trim()
    if(!value&&activeField!=='branch')return
    if(activeField==='name'&&!nameKey(value)){setError('Enter a valid restaurant name.');return}
    if(value.length>replyLimits[activeField]){setError('Please shorten this answer.');return}
    update({[activeField]:value});setReply('');setEditField(null);scrollChat()
    focusNext()
  }
  function chooseType(type:string,advance=true){if(type!==draftRef.current.foodType)update({foodType:type});setEditType(false);if(advance){scrollChat();focusNext()}}
  function useNeutral(){if(suggested){update({packaging:suggested,evidence:neutralEvidence,researchMode:'demo'});setReply('');setEditField(null);scrollChat();focusNext()}}
  async function attach(files:File[]){
    if(!files.length)return
    if(draftRef.current.references.length+files.length>3){setError('Choose up to three reference images.');return}
    setBusy(true);try{const prepared=[];for(const file of files)prepared.push({id:`local-reference-${crypto.randomUUID()}`,name:file.name,src:await prepareCardPhoto(file)});if(alive.current){const references=[...draftRef.current.references,...prepared];if(researchDraft)researchBrief({references});else update({references})}}catch(err){if(alive.current)setError(err instanceof Error?err.message:'Could not prepare reference.')}finally{if(alive.current)setBusy(false)}
  }
  function removeReference(index:number){
    const references=draftRef.current.references.filter((_,i)=>i!==index)
    if(researchDraft)researchBrief({references})
    else update({references})
  }
  function referenceControls(){return <div className="restaurant-inline-references">
    {draft.references.length>0&&<ul className="restaurant-brief-references">{draft.references.map((reference,index)=><li className="restaurant-reference-chip" key={reference.id??index}><img src={reference.src} alt="" className="size-10 shrink-0 rounded-md object-contain"/><span className="min-w-0 flex-1 truncate text-xs font-medium text-brand-navy" title={reference.name}>{reference.name}</span><Button variant="ghost" size="sm" className="size-9 p-0" aria-label={`Remove ${reference.name}`} disabled={busy} onClick={()=>removeReference(index)}><X size={14}/></Button></li>)}</ul>}
    <div className="flex flex-wrap items-center gap-2"><Button variant="ghost" size="sm" disabled={busy||draft.references.length>=3} onClick={()=>fileRef.current?.click()}><UploadSimple size={15} aria-hidden/>Add photos</Button><span className="text-[11px] text-text-secondary">{draft.references.length} of 3 local references · not analyzed</span></div>
  </div>}
  function saveComplete(){
    if(researchActive&&(!researchDraft||!researchChoice||!presentation.trim())){setError('Review the example findings and choose packaging first.');return}
    const why=locationProblem(draft,options)
    if(why||duplicate){setError(why||'That restaurant already exists. Select it instead.');return}
    try{const next={...draft,name:draft.name.trim(),researchPrompt:restaurantResearchPrompt(draft)};saveRestaurantSetup(next);onUse(next)}catch(err){setError(err instanceof Error?err.message:'Could not save this restaurant.')}
  }
  const reviewReady=researchDraft&&!!researchChoice?.trim()&&!!presentation.trim()&&ready
  const exactExample=draft.name===demoRestaurant&&draft.dish===demoDish&&draft.foodType==='bowl'
  const sampleVariant=exactExample?researchOptions.findIndex(option=>option.value===researchChoice):-1
  const previewSrc=sampleVariant===0?'/img/create/restaurant-preview-kraft.webp':sampleVariant===1?'/img/create/restaurant-preview-white.webp':null
  const detailCount=[hasName,!!draft.dish.trim()&&validType(draft.foodType),!!draft.packaging.trim(),!!draft.evidence.trim()||!!draft.references.length].filter(Boolean).length
  const profileStatus=duplicate?'Existing restaurant':researchActive&&!researchDraft?'Preparing simulated findings':researchDraft?(reviewReady?'Ready for approval':'Needs confirmation'):ready?'Ready for dish photo':hasName?'Draft profile':'No restaurant yet'
  const replyStatus=researchActive?(researchDraft?'Review draft':'Preparing example'):briefing?(briefSubmitted?'Clarify details':'Add a brief'):activeField?replyLabels[activeField]:duplicate?'Already in your library':ready?'Profile ready': 'Choose a food type'
  const displayRow=(label:string,value:string,onEdit:()=>void)=><div className="flex min-w-0 items-start justify-between gap-2 border-b border-border-divider py-3 last:border-b-0"><div className="min-w-0"><dt className="text-[11px] font-semibold text-text-secondary">{label}</dt><dd className={`mt-1 break-words text-sm leading-relaxed ${value?'font-medium text-brand-navy':'text-text-secondary'}`}>{value||'Not added'}</dd></div><Button variant="ghost" size="sm" className="size-10 p-0" aria-label={`Edit ${label.toLowerCase()}`} onClick={onEdit}><PencilSimple size={14} aria-hidden/></Button></div>
  return <section aria-labelledby={id} className={"restaurant-setup "+(modal?'h-full':'mt-3 rounded-2xl border border-border-default')+" flex min-h-0 flex-col overflow-hidden bg-surface-card"}>
    <header className="restaurant-setup-header shrink-0 flex items-center justify-between gap-3 border-b border-border-default px-4 py-3 sm:px-6 sm:py-4"><div className="flex min-w-0 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink"><Storefront size={22} aria-hidden/></span><div className="min-w-0"><h3 id={id} className="text-lg font-bold leading-tight text-brand-navy sm:text-xl">Add a restaurant</h3><p className="text-xs text-text-secondary">Build a reusable restaurant profile in conversation</p></div></div><div className="flex shrink-0 items-center gap-2">{modal&&<Button variant="ghost" size="sm" className="size-11 p-0" aria-label="Close restaurant setup" onClick={onCancel}><X size={19} aria-hidden/></Button>}</div></header>
    <div className={`grid min-h-0 flex-1 overflow-hidden ${initialWelcome?'grid-rows-[minmax(0,1fr)]':'grid-rows-[minmax(0,1fr)_auto]'} ${!initialWelcome&&profileOpen?'lg:grid-cols-[minmax(0,1fr)_clamp(240px,25%,300px)] lg:grid-rows-[minmax(0,1fr)]':''}`}>
      <div className="restaurant-conversation flex min-h-0 min-w-0 flex-col overflow-hidden bg-white">
        <div hidden={initialWelcome} className="restaurant-conversation-heading shrink-0 flex items-center justify-between gap-2 border-b border-border-divider px-4 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2"><span className="restaurant-conversation-dot" aria-hidden/><p className="truncate text-xs font-semibold text-brand-navy">{manualMode?'Guided conversation':'Restaurant setup'}</p></div>
          <span className="max-w-[52%] truncate rounded-full bg-surface-card px-2.5 py-1 text-[11px] font-semibold text-text-secondary" title={replyStatus}>{replyStatus}</span>
        </div>
        <div className={`restaurant-chat-transcript min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 ${initialWelcome?'restaurant-welcome-transcript':''}`}>
        <div className={`mx-auto space-y-4 ${initialWelcome?'restaurant-welcome-shell':'max-w-[46rem]'}`}>
          {manualMode&&!researchActive&&<div className="restaurant-demo-notice flex items-start gap-2.5 rounded-xl border border-border-divider bg-surface-card px-3.5 py-2.5 text-xs leading-relaxed text-text-secondary"><Sparkle size={15} className="shrink-0 text-accent-ink" aria-hidden/><p><span className="font-semibold text-brand-navy">Local assistant.</span> No live brand research or photo analysis.</p></div>}
          <div role="log" aria-label="Restaurant setup conversation" aria-live="polite" aria-relevant="additions text" className="space-y-4 sm:space-y-5">
            {briefing&&<div className="restaurant-brief-entry space-y-4">
              {initialWelcome&&<div className="restaurant-welcome">
                <div className="restaurant-welcome-intro"><span className="restaurant-welcome-mark"><Sparkle size={27} aria-hidden/></span><p className="restaurant-welcome-eyebrow">Studio Assistant</p><h4>Tell us about the restaurant</h4><p>Share anything you know. A name, location, menu link or a few photos is enough to get started. We'll organize your brief and clarify what is missing.</p></div>
                <form className="restaurant-welcome-composer ui-composer-surface" onSubmit={event=>{event.preventDefault();submitBrief()}}>
                  <label htmlFor={id+'-open-brief'} className="sr-only">Restaurant brief</label>
                  <Textarea unstyled id={id+'-open-brief'} aria-label="Restaurant brief" rows={4} maxLength={1000} className="restaurant-welcome-textarea" placeholder="Give us anything about the restaurant…" value={openBrief} onChange={event=>{setOpenBrief(event.target.value);setError('')}}/>
                  {draft.references.length>0&&<ul className="restaurant-brief-references restaurant-welcome-refs">{draft.references.map((reference,index)=><li className="restaurant-reference-chip" key={reference.id??index}><img src={reference.src} alt="" className="size-10 shrink-0 rounded-md object-contain"/><span className="min-w-0 flex-1 truncate text-xs font-medium text-brand-navy" title={reference.name}>{reference.name}</span><Button variant="ghost" size="sm" className="size-9 p-0" aria-label={`Remove brief image ${reference.name}`} disabled={busy} onClick={()=>update({references:draftRef.current.references.filter((_,i)=>i!==index)})}><X size={14}/></Button></li>)}</ul>}
                  {linkOpen&&<div className="restaurant-welcome-link-row"><Input type="url" aria-label="Website or menu URL" placeholder="https://…" value={briefLink} onChange={event=>setBriefLink(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();addBriefLink()}}}/><Button type="button" variant="secondary" size="sm" onClick={addBriefLink}>Add</Button><Button type="button" variant="ghost" size="sm" aria-label="Cancel link" onClick={()=>setLinkOpen(false)}><X size={16}/></Button></div>}
                  <div className="restaurant-welcome-actions"><div className="restaurant-welcome-tools"><Button type="button" variant="ghost" size="sm" disabled={busy||draft.references.length>=3} onClick={()=>fileRef.current?.click()}><UploadSimple size={17} aria-hidden/>Add photos</Button><Button type="button" variant="ghost" size="sm" aria-expanded={linkOpen} onClick={()=>setLinkOpen(open=>!open)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M10 13.5l4-4M7.8 15.9l-1.6 1.6a3.6 3.6 0 005.1 5.1l4.3-4.3a3.6 3.6 0 000-5.1M16.2 8.1l1.6-1.6a3.6 3.6 0 00-5.1-5.1L8.4 5.7a3.6 3.6 0 000 5.1" transform="translate(0 1) scale(.92)"/></svg>Add link</Button></div><Button variant="primary" type="submit" className="restaurant-welcome-send min-h-11" disabled={busy||(!openBrief.trim()&&!draft.references.length)}>Continue <ArrowRight size={17} aria-hidden/></Button></div>
                </form>
                <div className="restaurant-welcome-secondary"><p>Up to 3 optional photos · logo, food or packaging</p><div className="flex flex-wrap justify-center gap-1">{!hasName&&<Button variant="ghost" size="sm" className="min-h-11" onClick={loadExample}>Try Juniper &amp; Grain example</Button>}<Button variant="ghost" size="sm" className="min-h-11" onClick={()=>setManualMode(true)}>Manual setup</Button></div></div>
                <p className="restaurant-welcome-local">Local setup preview. Images and links stay local and aren't analyzed or fetched.</p>
                {error&&<LiveMessage id={id+'-error'} role="alert" className="mt-2 text-xs font-medium text-accent-ink">{error}</LiveMessage>}
              </div>}
              {briefSubmitted&&<div className="restaurant-brief-clarification space-y-4">
                <AssistantTurn><p className="font-semibold">Tell us about the restaurant</p><p className="mt-1 text-xs text-text-secondary">We'll use what you provide to build an editable restaurant profile.</p></AssistantTurn>
                <UserTurn label="restaurant brief" onEdit={()=>setBriefSubmitted(false)}>{openBrief.trim()||`${draft.references.length} reference image(s) attached`}</UserTurn>
                <AssistantTurn wide><div className="restaurant-inline-question"><h5>{hasName?"Let’s confirm the restaurant details.":'Which restaurant are these references for?'}</h5><p>{draft.branch?'Name and location are ready to review.':'Add a branch or area if you know it; otherwise leave it blank.'} {draft.packaging?'We’ll review your packaging in the findings.':'We’ll clarify visual details after the example findings.'}</p>
                  <div className="restaurant-inline-fields">
                    <div><label htmlFor={id+'-brief-name'}>Restaurant name</label><Input id={id+'-brief-name'} value={draft.name} maxLength={120} onChange={e=>apply({...draftRef.current,name:e.target.value})} placeholder="Enter restaurant name"/></div>
                    <div><label htmlFor={id+'-brief-location'}>Branch or area <span className="font-normal">(optional)</span></label><Input id={id+'-brief-location'} aria-label="Branch or area" value={draft.branch} maxLength={120} onChange={e=>apply({...draftRef.current,branch:e.target.value})} placeholder="e.g. City, neighbourhood"/></div>
                  </div>{referenceControls()}
                </div></AssistantTurn>
              </div>}
            </div>}
            {!researchActive&&manualMode&&<AssistantTurn><p className="font-semibold">Which restaurant are we adding?</p><p className="mt-1 text-xs text-text-secondary">Let's complete a reusable profile for its dish photos.</p></AssistantTurn>}
            {hasName&&manualMode&&!researchActive&&<UserTurn label="restaurant name" onEdit={()=>editAnswer('name')}>{draft.name}</UserTurn>}
            {!!draft.branch&&manualMode&&!researchActive&&<UserTurn label="branch" onEdit={()=>editAnswer('branch')}>{draft.branch}</UserTurn>}
            {!initialWelcome&&duplicate&&<AssistantTurn><p className="font-semibold">Already in the restaurant list</p><p className="mt-1 text-xs text-text-secondary">Let's use {duplicate}'s existing profile, or edit the name above.</p></AssistantTurn>}
            {!duplicate&&manualMode&&!researchActive&&<div className="restaurant-research-start rounded-2xl border border-border-default p-4">
              <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink"><Sparkle size={20} aria-hidden/></span><div className="min-w-0 flex-1"><p className="text-sm font-bold text-brand-navy">Research-first setup</p><p className="mt-1 text-xs leading-relaxed text-text-secondary">Build an editable starting profile from simulated example findings, then review what the assistant needs clarified.</p></div></div>
              <div className="mt-3 flex flex-wrap items-center gap-2">{!hasName&&<Button variant="secondary" size="sm" className="min-h-11" onClick={loadExample}>Try Juniper &amp; Grain example</Button>}</div>
              <p className="mt-2 text-[11px] leading-relaxed text-text-secondary">{hasName?'Or continue with the guided manual questions below.':'Enter a restaurant name or try a fictional example. No live research is connected.'}</p>
            </div>}
            {researchActive&&<div className="restaurant-research-workspace space-y-4">
              <UserTurn>{openBrief.trim()||[draft.name,draft.branch,draft.dish].filter(Boolean).join(' · ')}</UserTurn>
              <AssistantTurn wide><div className="restaurant-inline-question">
              <div className="restaurant-research-title">
                <div><p className="text-[11px] font-semibold text-accent-ink">SIMULATED RESEARCH</p><h4 className="mt-1 text-lg font-bold text-brand-navy">{researchDraft?'Review the drafted profile':'Preparing your research draft'}</h4><p className="mt-1 text-xs text-text-secondary">{draft.name} · Local example only</p></div>

              </div>
              <div className={`restaurant-research-progress rounded-2xl border border-border-default bg-surface-card p-4 ${researchDraft?'is-complete':''}`} aria-label="Research progress">
                <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-brand-navy">{researchDraft?'Example findings ready':'Preparing example findings'}</p><span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent-ink">{researchDraft?'3 of 3':`${researchPhase-1} of 3`}</span></div>
                <ol className="mt-3 space-y-2.5">{researchStages.map((stage,index)=>{const done=researchPhase>index+1,active=researchPhase===index+1;return <li key={stage} className="flex items-center gap-2.5 text-xs"><span aria-hidden className={`restaurant-research-marker ${done?'is-done':active?'is-active':''}`}>{done?<Check size={13}/>:active?<span className="restaurant-research-spinner"/>:<span>{index+1}</span>}</span><span className={done||active?'font-medium text-brand-navy':'text-text-secondary'}>{stage}</span>{active&&<span className="ml-auto text-[11px] text-text-secondary">In progress</span>}</li>})}</ol>
                <p className="mt-3 text-[11px] leading-relaxed text-text-secondary">Uses local example patterns only; nothing is fetched or verified online.</p>
              </div></div></AssistantTurn>
              {researchDraft&&<>
                <AssistantTurn wide><div className="restaurant-inline-question restaurant-findings-start"><h5>Here are the editable findings.</h5><p>Confirm the food presentation and choose the packaging direction. Adjust any suggested detail before approving the profile.</p></div></AssistantTurn>
                {<AssistantTurn wide><div className="restaurant-research-card rounded-2xl border border-border-default bg-white p-4">
                  <p className="text-[11px] font-semibold text-accent-ink">PROVIDED BY YOU · NOT VERIFIED</p><h5 className="mt-1 text-sm font-bold text-brand-navy">Reference materials</h5>

                  {referenceControls()}
                  <p className="mt-2 text-[11px] text-text-secondary">Provided references and links are retained locally and have not been analyzed or opened.</p>
                </div></AssistantTurn>}
                <AssistantTurn wide><div className="restaurant-research-findings-grid grid gap-3">
                <div className="restaurant-research-card rounded-2xl border border-border-default bg-white p-4">
                  <div className="flex items-start justify-between gap-2"><div><p className="text-[11px] font-semibold text-accent-ink">MENU CONTEXT · EXAMPLE FINDING</p><h5 className="mt-1 text-sm font-bold text-brand-navy">Food presentation</h5></div><span className="restaurant-research-pill">Editable</span></div>
                  <label className="mt-3 block text-xs font-semibold text-text-secondary" htmlFor={id+'-research-dish'}>Reference dish</label><Input id={id+'-research-dish'} value={draft.dish} maxLength={120} onChange={event=>editResearchDish(event.target.value)} />
                  <label className="mt-3 block text-xs font-semibold text-text-secondary" htmlFor={id+'-presentation'}>Presentation guidance</label><Textarea id={id+'-presentation'} rows={3} maxLength={180} value={presentation} onChange={event=>editPresentation(event.target.value)} />
                  <p className="mt-2 text-[11px] text-text-secondary">{draft.references.length?'Source: editor supplied local references; not analyzed. ':''}{openBrief.trim()?'Editor brief provided; ':''}Presentation wording is an editable local suggestion, not verified evidence.</p>
                </div>
                <div className="restaurant-research-card rounded-2xl border border-border-default bg-white p-4">
                  <div className="flex items-start justify-between gap-2"><div><p className="text-[11px] font-semibold text-accent-ink">VISUAL FORMAT · EXAMPLE FINDING</p><h5 className="mt-1 text-sm font-bold text-brand-navy">Food type and camera</h5></div><span className="restaurant-research-pill">Editable</span></div>
                  <label className="mt-3 block text-xs font-semibold text-brand-navy" htmlFor={id+'-research-type'}>Food type · selects photo framing</label><Select id={id+'-research-type'} aria-label="Research food type" className="mt-2" value={draft.foodType} onChange={event=>editResearchType(event.target.value)}>{Object.keys(ANGLE_BY_FOOD).map(type=><option key={type} value={type}>{typeLabel(type)} · {ANGLE_BY_FOOD[type]==='horizontal'?'Low three-quarter':'Overhead'}</option>)}</Select><div className="restaurant-framing-summary mt-3"><Camera size={19} aria-hidden/><div><p className="text-xs font-semibold text-brand-navy">{typeLabel(draft.foodType)} · {ANGLE_BY_FOOD[draft.foodType]==='horizontal'?'Low three-quarter':'Overhead'}</p><p className="text-[11px] text-text-secondary">Neutral studio backdrop · no logo required</p></div></div>
                </div></div></AssistantTurn>
                <AssistantTurn wide><div className="restaurant-research-card restaurant-uncertainty rounded-2xl border border-border-default p-4">
                  <p className="text-[11px] font-semibold text-accent-ink">NEEDS YOUR CONFIRMATION</p><h5 className="mt-1 text-sm font-bold text-brand-navy">Which packaging direction should the profile use?</h5><p className="mt-1 text-xs leading-relaxed text-text-secondary">These are suggestions, not observations. Choose one or enter your own details.</p>
                  <div role="group" aria-label="Packaging direction" className="mt-3 grid gap-2 sm:grid-cols-2">{researchOptions.map(option=><button type="button" key={option.label} aria-pressed={researchChoice===option.value} onClick={()=>chooseResearchPackage(option.value,true)} className={`restaurant-research-choice ${researchChoice===option.value?'is-selected':''}`}><span className="restaurant-research-choice-icon"><Camera size={19} aria-hidden/></span><span className="min-w-0 flex-1"><span className="block text-xs font-bold">{option.label}</span><span className="mt-1 block text-[11px] leading-relaxed">{option.note}</span><span className="mt-1 block text-[11px] leading-relaxed">{option.value}</span></span>{researchChoice===option.value&&<Check size={17} className="shrink-0" aria-hidden/>}</button>)}</div>
                  <label className="mt-3 block text-xs font-semibold text-text-secondary" htmlFor={id+'-custom-packaging'}>Or describe the packaging yourself</label><Input id={id+'-custom-packaging'} maxLength={180} value={researchChoice??''} placeholder="Unmarked container shape and material…" onChange={event=>chooseResearchPackage(event.target.value)}/>
                </div></AssistantTurn>
                {reviewReady&&<AssistantTurn wide><div className="restaurant-final-review">
                  <div className="restaurant-inline-question"><span className="restaurant-review-status"><Check size={16} aria-hidden/>Ready for your approval</span><h5>Review the restaurant profile</h5><p>Check how the restaurant style comes together. Refine the details if needed, then approve to continue to Dish Photo.</p></div>
                  <div className="restaurant-final-review-grid"><div className="restaurant-final-summary"><h6>{draft.name}</h6>{draft.branch&&<p>{draft.branch}</p>}<dl>{[['Reference dish',draft.dish],['Food type and angle',`${typeLabel(draft.foodType)} · ${ANGLE_BY_FOOD[draft.foodType]==='horizontal'?'Low three-quarter':'Overhead'}`],['Packaging',researchChoice||''],['Presentation',presentation]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>
                    <figure className="restaurant-final-preview">{previewSrc?<img src={previewSrc} alt={`Illustrative lemon herb chicken bowl in ${sampleVariant===0?'kraft':'white'} fibre packaging`}/>:<div className="restaurant-preview-placeholder"><Camera size={28} aria-hidden/><p>No matching example preview available</p><span>Continue to Dish Photo after approval to create the requested visual.</span></div>}<figcaption><strong>{previewSrc?'Example preview':'Visual preview'}</strong><span>{previewSrc?'Pre-generated fictional example; not a new generation or image verification. Custom presentation changes are not rendered.':'No live image generation performed.'}</span></figcaption></figure>
                  </div><p className="text-[11px] text-text-secondary">Approval saves this local profile, not a published restaurant or approved image style.</p>
                </div></AssistantTurn>}
              </>}

            </div>}
            {hasName&&!duplicate&&manualMode&&!researchActive&&<>
              <AssistantTurn><p className="font-semibold">Which dish best represents {draft.name}?</p><p className="mt-1 text-xs text-text-secondary">A familiar menu item helps establish the packaging and camera framing.</p>{!draft.dish.trim()&&<div role="group" aria-label="Quick dish replies" className="mt-3 flex flex-wrap gap-1.5">{['Chicken bowl','Burger','Wrap','Salad'].map(dish=><button type="button" className="min-h-11 rounded-full border border-border-default bg-white px-3 text-xs font-semibold text-brand-navy hover:border-primary hover:bg-primary-soft" key={dish} onClick={()=>{update({dish});setReply('');setEditField(null);scrollChat();focusNext()}}>Choose {dish.toLowerCase()}</button>)}</div>}{!draft.branch&&<Button variant="secondary" size="sm" className="mt-2 min-h-10" onClick={()=>editAnswer('branch')}>Add branch (optional)</Button>}</AssistantTurn>
              {draft.dish&&<UserTurn label="reference dish" onEdit={()=>editAnswer('dish')}>{draft.dish}</UserTurn>}
              {draft.dish&&<AssistantTurn><p className="font-semibold">{validType(draft.foodType)?`I suggest ${typeLabel(draft.foodType).toLowerCase()} framing.`:'Which food type fits this dish?'}</p><p className="mt-1 text-xs text-text-secondary">Choose a type to use its photo angle. You can change the suggestion.</p><div ref={foodTypeRef} role="group" aria-label="Suggested food types" className="mt-3 flex flex-wrap gap-1.5">{quickTypes.map(type=><button type="button" key={type} onClick={e=>chooseType(type,e.detail===0)} aria-pressed={draft.foodType===type} className={`restaurant-food-type inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:min-h-9 ${draft.foodType===type?'border-accent-button bg-accent-button text-on-accent-button':'border-border-default bg-surface-card text-brand-navy hover:border-accent-button'}`}><span aria-hidden className="grid size-3.5 shrink-0 place-items-center">{draft.foodType===type&&<Check size={14} aria-hidden/>}</span>{typeLabel(type)}</button>)}</div>{editType||!validType(draft.foodType)?<Select aria-label="Food type" className="mt-2" value={draft.foodType} onChange={e=>chooseType(e.target.value)}><option value="">Select type</option>{Object.keys(ANGLE_BY_FOOD).map(type=><option key={type} value={type}>{typeLabel(type)}</option>)}</Select>:<Button variant="ghost" size="sm" className="mt-2" onClick={()=>setEditType(true)}>More food types</Button>}</AssistantTurn>}
              {draft.dish&&validType(draft.foodType)&&<AssistantTurn><p className="font-semibold">How is the main dish served?</p><p className="mt-1 text-xs text-text-secondary">Describe its packaging, or use a neutral sample as a starting point. Separate sides and sauces stay outside the main container.</p>
                {suggested&&!draft.evidence&&!draft.references.length&&<div className="restaurant-suggestion mt-3 rounded-xl border border-border-default bg-background-warm p-3.5"><p className="flex items-center gap-2 text-xs font-semibold text-brand-navy"><Camera size={15} aria-hidden/>Neutral studio suggestion</p><p className="mt-1 text-xs leading-relaxed text-text-secondary">{suggested}</p><Button variant="secondary" size="sm" className="restaurant-suggestion-action mt-3 min-h-11 whitespace-normal text-left" onClick={useNeutral} disabled={busy}>Use neutral suggestion</Button></div>}
              </AssistantTurn>}
              {draft.packaging&&<UserTurn label="packaging" onEdit={()=>editAnswer('packaging')}>{draft.packaging}</UserTurn>}
              {draft.packaging&&<AssistantTurn><p className="font-semibold">Do you have a source or photo reference?</p><p className="mt-1 text-xs text-text-secondary">Attach a real reference, or write where you verified the packaging. If you use the neutral suggestion, it remains unverified.</p><Button variant="secondary" size="sm" className="mt-2 min-h-10" disabled={busy||draft.references.length>=3} onClick={()=>fileRef.current?.click()}><UploadSimple size={15} aria-hidden/>Attach reference</Button></AssistantTurn>}
              {draft.evidence&&<UserTurn label="source or evidence" onEdit={()=>editAnswer('evidence')}>{draft.evidence===neutralEvidence?'Use neutral suggestion':draft.evidence}</UserTurn>}
              {!!draft.references.length&&<UserTurn>{draft.references.length} reference image{draft.references.length>1?'s':''} attached</UserTurn>}
              {ready&&<AssistantTurn><div className="flex items-start gap-2"><Check size={18} className="shrink-0 text-accent-ink" aria-hidden/><div><p className="font-semibold">The restaurant profile is ready.</p><p className="mt-1 text-xs text-text-secondary">Save it to continue to the dish photo. Reusable style approval is separate.</p></div></div></AssistantTurn>}
            </>}
          </div><div ref={chatEnd}/>
        </div></div>
        <Input ref={fileRef} unstyled type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label="Meal or packaging references" tabIndex={-1} disabled={busy||draft.references.length>=3} onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void attach(files)}}/>
        {!researchActive&&!briefing&&<div className="restaurant-chat-composer sticky bottom-0 shrink-0 border-t border-border-default bg-white px-4 py-3 sm:px-6">
          <form className="mx-auto max-w-[42rem]" onSubmit={e=>{e.preventDefault();sendReply()}}>
            {editField&&<div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-brand-navy"><span>Editing {replyLabels[editField].toLowerCase()}</span><Button size="sm" variant="ghost" onClick={()=>{setEditField(null);setReply('')}}>Cancel edit</Button></div>}
            <div className="ui-composer-surface restaurant-composer-surface border border-border-default bg-white px-2.5 pb-2 pt-2 shadow-sm">
              <label htmlFor={id+"-reply"} className="px-2 text-xs font-semibold text-text-secondary">{activeField?replyLabels[activeField]:'Your reply'}</label>
              <div className="flex items-end gap-2">
                <Textarea unstyled id={id+"-reply"} ref={composer} aria-label="Restaurant reply" autoFocus={modal&&!!activeField} aria-describedby={error?id+"-error":undefined} rows={1} maxLength={activeField?replyLimits[activeField]:480} className="restaurant-reply min-h-11 max-h-24 min-w-0 flex-1 resize-none rounded-lg bg-transparent px-2 py-2 text-sm text-brand-navy placeholder:text-text-tertiary" disabled={!activeField||busy} placeholder={activeField?`Enter ${replyLabels[activeField].toLowerCase()}…`:duplicate?'Choose the existing restaurant':ready?'Profile ready to save':'Select a food type above'} value={reply} onChange={e=>{setReply(e.target.value);setError('')}} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!e.repeat){e.preventDefault();sendReply()}}}/>
                <Button variant="primary" type="submit" className="restaurant-send h-11 shrink-0 gap-1.5 whitespace-nowrap" aria-label="Send reply" disabled={!activeField||(!reply.trim()&&activeField!=='branch')||busy}><span className="hidden sm:inline">Send</span><ArrowUp size={17} aria-hidden/></Button>
              </div>
            </div>
          </form>
        </div>}
      </div>
      {!initialWelcome&&<aside aria-label="Restaurant profile preview" className={`restaurant-chat-profile min-h-0 min-w-0 overflow-y-auto overscroll-contain border-t border-border-default bg-white px-4 py-2 sm:px-6 ${profileOpen?'max-h-[28dvh] lg:max-h-none lg:border-l lg:border-t-0 lg:py-4':'max-h-none'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-brand-navy">Restaurant profile</p>
            {!profileOpen&&<div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs"><span className="min-w-0 break-words font-medium text-brand-navy">{draft.name||'Name not entered'}</span><span className="text-text-secondary">{ready?'Ready for dish photo':duplicate?'Existing restaurant':`${detailCount} of 4 details`}</span>{validType(draft.foodType)&&<span className="font-semibold text-accent-ink">{typeLabel(draft.foodType)} selected</span>}</div>}
          </div>
          {!wideProfile&&<Button variant="secondary" size="sm" aria-expanded={profileOpen} aria-controls={id+"-profile"} className="min-h-10 shrink-0" onClick={()=>setProfileOpen(open=>!open)}>{profileOpen?'Hide profile':'Show profile'}</Button>}
        </div>
        <div id={id+"-profile"} hidden={!profileOpen} className="mx-auto mt-3 max-w-[34rem] space-y-3">
          {profileOpen&&(!manualMode?<div className="restaurant-quiet-profile">
            <div className="restaurant-quiet-profile-top"><span className="restaurant-profile-avatar grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink"><Storefront size={18} aria-hidden/></span><div className="min-w-0"><p className="text-[11px] font-semibold text-text-secondary">{profileStatus}</p><h5>{draft.name||'Restaurant name'}</h5>{draft.branch&&<p className="text-xs text-text-secondary">{draft.branch}</p>}</div></div>
            <div className="restaurant-quiet-progress"><span>Profile details</span><strong>{detailCount} of 4</strong></div>
            <dl>{[['Reference dish',draft.dish],['Food type',validType(draft.foodType)?`${typeLabel(draft.foodType)} · ${ANGLE_BY_FOOD[draft.foodType]==='horizontal'?'Low three-quarter':'Overhead'}`:''],['Packaging',researchChoice||draft.packaging],['References',draft.references.length?`${draft.references.length} local image(s)`:'']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'Not added'}</dd></div>)}</dl>
            <p className="restaurant-quiet-source">No live source verification</p><p className="text-[11px] leading-relaxed text-text-secondary">Details update as you answer. Edit in the conversation; reusable image style is approved separately.</p>
          </div>:<>
          <div className="restaurant-profile-card overflow-hidden rounded-xl border border-border-default">
            <div className="restaurant-profile-hero flex items-start gap-3 border-b border-border-divider p-4"><span className="restaurant-profile-avatar grid size-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink"><Storefront size={21} aria-hidden/></span><div className="min-w-0 flex-1"><span className="text-[11px] font-semibold text-text-secondary">{profileStatus}</span><p className="mt-1 break-words text-base font-bold text-brand-navy">{draft.name||'Restaurant name'}</p><p className="mt-1 break-words text-xs text-text-secondary">{draft.branch||'No specified branch'}</p><div className="mt-2 flex flex-wrap items-center gap-1"><Button variant="ghost" size="sm" className="min-h-10" onClick={()=>editAnswer('name')}>Edit name</Button><Button variant="ghost" size="sm" className="min-h-10" onClick={()=>editAnswer('branch')}>Edit branch</Button></div></div>{ready&&<span className="shrink-0 text-positive-ink"><Check size={18}/></span>}</div>
            {!duplicate&&<div className="restaurant-profile-detail-count border-b border-border-divider px-4 py-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-brand-navy"><span>Profile details</span><span className="tabular-nums">{detailCount} of 4</span></div>
            </div>}
            {wideProfile&&!manualMode&&<Button variant="ghost" size="sm" className="m-2 min-h-10" aria-expanded={profileExpanded} onClick={()=>setProfileExpanded(x=>!x)}>{profileExpanded?'Hide details':'Show details'}</Button>}
            {wideProfile&&!manualMode&&!profileExpanded&&<div className="px-3 pb-3 space-y-2 text-xs text-text-secondary"><p>{researchDraft?'Example findings · awaiting approval':profileStatus}</p><p>No live source verification</p>{draft.dish&&<p className="font-medium text-brand-navy">{draft.dish}</p>}{researchChoice&&<p className="break-words font-medium text-brand-navy">{researchChoice}</p>}</div>}{(manualMode||!wideProfile||profileExpanded)&&<dl className="px-4">{researchActive&&<div className="border-b border-border-divider py-3"><dt className="text-[11px] font-semibold text-text-secondary">Research status</dt><dd className="mt-1 text-xs font-semibold text-accent-ink">{researchDraft?'Example findings · awaiting approval':'Preparing example findings'}</dd><p className="mt-1 text-[11px] leading-relaxed text-text-secondary">No live source verification</p></div>}{displayRow('Reference dish',draft.dish,()=>researchDraft?focusResearchField('-research-dish'):editAnswer('dish'))}{displayRow('Food type',validType(draft.foodType)?`${typeLabel(draft.foodType)} · ${ANGLE_BY_FOOD[draft.foodType]==='horizontal'?'Low three-quarter':'Overhead'}`:'',()=>{if(researchDraft){setProfileOpen(false);requestAnimationFrame(()=>document.querySelector<HTMLSelectElement>('[aria-label="Research food type"]')?.focus());return}if(!draftRef.current.dish){editAnswer('dish');return}setProfileOpen(false);setEditType(true);requestAnimationFrame(()=>{foodTypeRef.current?.scrollIntoView({block:'center'});foodTypeRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"],button')?.focus({preventScroll:true})})})}{displayRow('Packaging',researchActive?(researchChoice||''):draft.packaging,()=>researchDraft?focusResearchField('-custom-packaging'):editAnswer('packaging'))}{researchDraft&&displayRow('Food presentation',presentation,()=>focusResearchField('-presentation'))}{!draft.packaging&&suggested&&<div className="border-b border-border-divider py-3"><dt className="text-[11px] font-semibold text-text-secondary">Suggested packaging · not yet accepted</dt><dd className="mt-1 text-xs leading-relaxed text-brand-navy">{suggested}</dd></div>}{displayRow('Evidence',researchActive?'Simulated local example; no live source verification.':draft.evidence===neutralEvidence?'Neutral suggestion; not verified':draft.evidence|| (draft.references.length?`${draft.references.length} reference image(s) attached`:''),()=>editAnswer('evidence'))}</dl>}
          </div>
          <div className="restaurant-reference-card rounded-xl border border-border-default p-3.5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h5 className="text-[13px] font-semibold text-brand-navy">References</h5><p className="mt-0.5 text-xs text-text-secondary">{draft.references.length} of 3 images</p></div><Button variant="secondary" size="sm" className="min-h-10" disabled={busy||draft.references.length>=3} onClick={()=>fileRef.current?.click()}><UploadSimple size={15} aria-hidden/>{busy?'Preparing…':'Attach images'}</Button></div>
            {draft.references.length>0?<ul className="mt-3 space-y-2">{draft.references.map((reference,index)=><li className="flex min-w-0 items-center gap-2 rounded-lg border border-border-default p-2" key={reference.id??index}><img src={reference.src} alt={reference.name} className="size-16 shrink-0 rounded-lg bg-[#F7F7F7] object-contain"/><span className="min-w-0 flex-1 truncate text-xs font-medium text-brand-navy">{reference.name}</span><Button variant="ghost" size="sm" className="size-10 p-0" aria-label={`Remove ${reference.name}`} disabled={busy} onClick={()=>update({references:draftRef.current.references.filter((_,i)=>i!==index)})}><X size={14}/></Button></li>)}</ul>:<div className="restaurant-reference-empty mt-3 flex items-start gap-3 rounded-xl border border-dashed border-border-strong px-3 py-3"><Camera size={19} className="mt-0.5 shrink-0 text-accent-ink" aria-hidden/><p className="text-xs leading-relaxed text-text-secondary">Photos of the dish or packaging are optional. Attach them when available for later visual review.</p></div>}
          </div>
          <p className="text-[11px] leading-relaxed text-text-secondary">Style uses the selected candidate, shared photo policy and editor approval. Saving a restaurant does not publish it or approve an image style.</p>
          </>)}
        </div>
      </aside>}
    </div>
    {!initialWelcome&&<footer className="restaurant-chat-footer restaurant-context-footer">
      <div className="restaurant-footer-copy"><p>{researchActive?(researchDraft?(reviewReady?'Your profile is ready. Image-style approval happens separately.':'Complete the highlighted findings to continue.'):'Preparing an editable local example…'):briefing?'Confirm the restaurant details to create a draft.':ready?'Profile is ready. Reusable photo style is approved separately.':'Complete the remaining profile details.'}</p>{error&&<LiveMessage id={id+"-error"} role="alert" className="mt-2 text-xs font-medium text-accent-ink">{error}</LiveMessage>}</div>
      <div className="restaurant-context-actions">
        {briefing&&<><Button variant="ghost" size="sm" className="min-h-11" onClick={()=>setBriefSubmitted(false)}>Back</Button><Button variant="ghost" size="sm" className="min-h-11" onClick={()=>setManualMode(true)}>Manual setup</Button></>}
        {researchActive&&<><Button variant="ghost" size="sm" className="min-h-11" onClick={abandonResearch}>Back</Button>{reviewReady&&<Button variant="ghost" size="sm" className="min-h-11" onClick={()=>scrollInConversation('.restaurant-findings-start')}>Refine details</Button>}{!reviewReady&&<Button variant="ghost" size="sm" className="min-h-11" onClick={()=>{abandonResearch();setManualMode(true)}}>Switch to manual setup</Button>}</>}
        {manualMode&&!researchActive&&<><Button variant="ghost" size="sm" className="min-h-11" onClick={onCancel}>Cancel</Button>{!duplicate&&hasName&&!ready&&<Button variant="ghost" size="sm" className="min-h-11" disabled={busy} onClick={beginResearch}>Research restaurant</Button>}</>}
        {duplicate&&onUseExisting?<Button ref={footerAction} variant="primary" className="restaurant-save-action min-h-11" disabled={busy} onClick={()=>onUseExisting(duplicate,getRestaurantSetup(duplicate))}>Use existing <ArrowRight size={16} aria-hidden/></Button>:briefing?<Button variant="primary" className="restaurant-save-action min-h-11" disabled={!hasName||busy} onClick={beginResearch}><Sparkle size={16} aria-hidden/>Research restaurant</Button>:researchActive?(reviewReady?<Button ref={footerAction} variant="primary" className="restaurant-save-action min-h-11" disabled={busy} onClick={saveComplete}>Approve profile &amp; continue to photo <ArrowRight size={16} aria-hidden/></Button>:null):manualMode&&ready&&!reply.trim()&&!editField?<Button ref={footerAction} variant="primary" className="restaurant-save-action min-h-11" disabled={busy} onClick={saveComplete}>Save Restaurant &amp; Use <ArrowRight size={16} aria-hidden/></Button>:null}
      </div>
    </footer>}

  </section>
}

export function RestaurantStyleDialog({onCancel,...props}:{brief:LocationBrief;photo:string;photoSrc:string;onSaved:(name:string)=>void;onCancel:()=>void}){return <Dialog aria-label="Confirm Restaurant Style" onDismiss={onCancel} style={{width:"min(680px, calc(100vw - 24px))",maxHeight:"calc(100dvh - 24px)",padding:0}}><div className="relative"><button type="button" aria-label="Close restaurant style" onClick={onCancel} className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-background-warm text-text-secondary hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-focus"><X size={19} aria-hidden/></button><RestaurantStyleConfirmation {...props}/></div></Dialog>}

export function RestaurantStyleConfirmation({brief,photo,photoSrc,onSaved}:{
  brief:LocationBrief;photo:string;photoSrc:string;onSaved:(name:string)=>void
}){
  const [approved,setApproved]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState<number|null>(null)
  // The chosen image is reviewed by the operator. Do not infer identity or ingredients from it.
  const refs=[...(photo?[{name:'Current dish photo',src:photoSrc,value:photo,id:undefined}]:[]),...brief.references.map(r=>({...r,value:r.src}))]
  const choice=selected===null?undefined:refs[selected]
  const style=reusableRestaurantStyle(brief)
  const styleInstruction=restaurantStylePrompt(brief, choice ? (choice.name === 'Current dish photo' ? (choice.value.startsWith('data:') ? 'local-current-dish-photo' : choice.value) : choice.id ?? `local-reference-${brief.references.findIndex(r=>r.src===choice.value)+1}`) : null)
  function confirm(){
    if(!choice||!approved)return
    const id=nameKey(brief.name)
    try{
      saveReviewedRestaurant({id,name:brief.name.trim(),status:'draft',items:[{id:brief.foodType,foodType:brief.foodType,name:brief.dish,packaging:brief.packaging,evidence:'needs-photo-check'}]},{
        version:1,profileRecordId:getRestaurantSetup(brief.name)?.recordId,branch:brief.branch.trim(),sourceNote:brief.evidence,approvedReference:choice.value,
        referenceNames:brief.references.map(x=>x.name),style,researchPrompt:brief.researchPrompt??restaurantResearchPrompt(brief),styleInstruction,
      });onSaved(brief.name.trim())
    }catch(err){setError(err instanceof Error?err.message:'The style could not be saved in this browser.')}
  }
  return <section aria-label="Approve restaurant style" className="space-y-4 rounded-xl border border-border-default bg-white p-4 sm:p-6">
    <p className="pr-14 text-xs font-semibold uppercase tracking-wide text-accent-ink">Reusable image style</p>
    <h3 className="pr-12 text-lg font-bold leading-tight text-brand-navy">Select a Style Reference</h3><p className="text-sm text-text-secondary">Choose the reference for future {brief.name} orders. Save only the approved food-type and packaging rules, not this dish’s ingredients.</p>
    {refs.length ? <div className="flex flex-wrap gap-2">{refs.map((r,i)=><button type="button" key={i} aria-pressed={i===selected} onClick={()=>{setSelected(i);setApproved(false)}} className="relative min-w-0 w-28 rounded-lg border border-border-default p-2 text-xs break-words focus-visible:outline focus-visible:outline-primary aria-pressed:border-accent aria-pressed:bg-accent-soft"><img src={r.src} alt="" className="h-20 w-full object-contain"/>{i===selected&&<Check size={16} className="absolute right-2 top-2 rounded bg-white text-accent-ink" aria-hidden/>}{r.name}</button>)}</div> : <p className="text-sm">Generate a sample, attach a photo, or add a reference before continuing.</p>}
    <div className="grid gap-1 text-sm"><div>Packaging: {brief.packaging}</div><div>Camera: {ANGLE_BY_FOOD[brief.foodType]==='horizontal'?'Low three-quarter':'Overhead'}</div><div>Version 1 · Plain packaging, no printed logos or text.</div></div>
    {choice && <div aria-label="Simulated style response" className="flex gap-2 rounded-xl bg-background-warm p-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-primary"><Sparkle size={17} aria-hidden/></span><div><p className="text-xs font-semibold text-brand-navy">Studio Assistant · Simulated response</p><p className="mt-1 text-sm">Your reusable style draft is ready. I’ll remember this packaging and camera treatment for the selected food type, but each future order supplies its own ingredients. Confirm below to save it.</p></div></div>}
    <p className="text-xs text-text-secondary">The reusable style keeps food type, camera and packaging rules separate from each order’s ingredients.</p>
    <label className="flex items-start gap-2 text-sm"><Input unstyled type="checkbox" className="mt-1 size-4 shrink-0" checked={approved} onChange={e=>setApproved(e.target.checked)} disabled={!choice}/>I checked the selected reference and packaging description.</label>
    <button type="button" className={action} disabled={!choice||!approved} onClick={confirm}>Save Restaurant Style Locally</button>
    <p className="text-xs text-text-secondary">Local review: this template is assembled from verified inputs, not an AI analysis of the photo. Saving does not publish a restaurant.</p>
    {error&&<p role="alert">{error}</p>}
  </section>
}
