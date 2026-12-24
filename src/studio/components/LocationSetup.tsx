import { useId, useState } from 'react'
import { ANGLE_BY_FOOD, buildPrompt, newRestaurantPrompt } from '../promptSystem/buildPrompt'
import { nameKey, saveReviewedRestaurant } from '../promptSystem/restaurantStore'
import { prepareCardPhoto } from '../cardPhoto'

export type LocationBrief = {
  name: string; branch: string; dish: string; foodType: string; packaging: string; evidence: string;
  references: { name: string; src: string }[]
}
export const emptyLocation = (): LocationBrief => ({ name:'', branch:'', dish:'', foodType:'', packaging:'', evidence:'', references:[] })
const field = 'mt-1 block min-h-10 w-full rounded-lg border border-border-strong bg-white px-3 py-2 text-sm text-brand-navy'
const action = 'rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50'
export function locationProblem(v: LocationBrief, options: string[]): string {
  if (!v.name.trim() || !nameKey(v.name)) return 'Enter a restaurant name.'
  if (options.some(x => nameKey(x) === nameKey(v.name))) return 'This restaurant already exists. Select it from Location instead.'
  if (!v.dish.trim()) return 'Which dish is shown in this reference?'
  if (!Object.hasOwn(ANGLE_BY_FOOD, v.foodType)) return 'Choose a food type so the camera angle is defined.'
  if (!v.packaging.trim()) return 'What container shape and material can you verify?'
  if (!v.references.length && !v.evidence.trim()) return 'Add a reference image or say where you verified the packaging.'
  return ''
}
export function LocationSetup({ draft, onChange, onUse, onCancel, options }: {
  draft:LocationBrief; onChange:(v:LocationBrief)=>void; onUse:()=>void; onCancel:()=>void; options:string[]
}) {
  const id=useId(), [error,setError]=useState(''), [busy,setBusy]=useState(false)
  const set=(key:keyof LocationBrief, value:string)=>{onChange({...draft,[key]:value});setError('')}
  const prompt = newRestaurantPrompt(draft.name || '{restaurant}', [draft.dish || '{dish}']) + '\nUse the supplied references and verified sources. Separate source facts from assumptions. Ask a single missing-evidence question before rendering. If no research provider is available, mark research unavailable rather than guessing.'
  return <section aria-labelledby={id} className="mt-3 space-y-3 rounded-xl border border-border-default p-4 md:col-span-2">
    <div><p className="text-xs font-semibold uppercase tracking-wide text-accent-ink">Restaurant setup · 1 of 2</p><h3 id={id} className="mt-1 text-lg font-bold text-brand-navy">Create a restaurant brief</h3><p className="mt-1 text-sm text-text-secondary">Start with the dish and its actual packaging. This review uses the evidence you provide; live web research is not connected.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">{([['name','Restaurant name'],['branch','Branch or area (optional)'],['dish','Reference dish']] as const).map(([key,label])=><label key={key} className="text-sm font-semibold">{label}<input maxLength={120} className={field} value={draft[key]} onChange={e=>set(key,e.target.value)}/></label>)}
      <label className="text-sm font-semibold">Food type<select aria-label="Food type" className={field} value={draft.foodType} onChange={e=>set('foodType',e.target.value)}><option value="">Select type</option>{Object.keys(ANGLE_BY_FOOD).map(type=><option key={type} value={type}>{type}</option>)}</select></label></div>
    <label className="block text-sm font-semibold">Observed packaging<textarea maxLength={390} rows={2} className={field} value={draft.packaging} onChange={e=>set('packaging',e.target.value)} placeholder="e.g. Shallow oval fibre bowl, light brown rim, lid removed"/></label>
    <label className="block text-sm font-semibold">Evidence or source note<input maxLength={480} className={field} value={draft.evidence} onChange={e=>set('evidence',e.target.value)} placeholder="Where was this packaging verified?"/></label>
    <label className="block text-sm font-semibold">Meal or packaging references<input className={field} type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy || draft.references.length>=3} onChange={async e=>{
      const files=Array.from(e.target.files??[]);e.target.value='';if(!files.length)return;
      if(files.length+draft.references.length>3){setError('Choose up to three reference images.');return}
      setBusy(true);try {const next=[];for(const f of files)next.push({name:f.name,src:await prepareCardPhoto(f)});onChange({...draft,references:[...draft.references,...next]});setError('')}catch(err){setError(err instanceof Error?err.message:'Could not prepare reference.')}finally{setBusy(false)}
    }}/></label>
    {draft.references.length>0&&<ul className="flex flex-wrap gap-3">{draft.references.map((r,i)=><li key={i} className="w-24 text-xs"><img src={r.src} alt={r.name} className="h-16 w-full rounded object-contain"/><button type="button" className="underline" onClick={()=>onChange({...draft,references:draft.references.filter((_,idx)=>idx!==i)})}>Remove {r.name}</button></li>)}</ul>}
    <details className="text-sm"><summary className="cursor-pointer font-semibold">Research prompt · preview</summary><pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap text-xs">{prompt}</pre></details>
    {error&&<p role="alert" className="text-sm text-accent-ink">{error}</p>}
    <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} className={action} onClick={()=>{const why=locationProblem(draft,options);if(why)setError(why);else onUse()}}>Use Brief in This Draft</button><button type="button" className="text-sm font-semibold" onClick={onCancel}>Cancel</button></div>
  </section>
}

export function RestaurantStyleConfirmation({brief,photo,photoSrc,onSaved}:{
  brief:LocationBrief;photo:string;photoSrc:string;onSaved:(name:string)=>void
}){
  const [approved,setApproved]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState<number|null>(null)
  // The chosen image is reviewed by the operator. Do not infer identity or ingredients from it.
  const refs=[...(photo?[{name:'Current dish photo',src:photoSrc,value:photo}]:[]),...brief.references.map(r=>({...r,value:r.src}))]
  const choice=selected===null?undefined:refs[selected]
  const style=buildPrompt({dish:'{dish_name}',ingredients:['{verified_visible_ingredients}'],foodType:brief.foodType,packaging:brief.packaging})
  function confirm(){
    if(!choice||!approved)return
    const id=nameKey(brief.name)
    try{
      saveReviewedRestaurant({id,name:brief.name.trim(),status:'draft',items:[{id:brief.foodType,foodType:brief.foodType,name:brief.dish,packaging:brief.packaging,evidence:brief.references.length?'documented':'needs-photo-check'}]},{
        version:1,branch:brief.branch.trim(),sourceNote:brief.evidence,approvedReference:choice.value,
        referenceNames:brief.references.map(x=>x.name),style,
      });onSaved(brief.name.trim())
    }catch(err){setError(err instanceof Error?err.message:'The style could not be saved in this browser.')}
  }
  return <section aria-label="Approve restaurant style" className="space-y-3 rounded-xl border border-border-default bg-white p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-accent-ink">Restaurant setup · 2 of 2</p>
    <h3 className="text-lg font-bold">Select a Style Reference</h3><p className="text-sm text-text-secondary">Choose what future {brief.name} orders should match. Only approved packaging and framing carry over, not this dish’s ingredients.</p>
    {refs.length ? <div className="flex flex-wrap gap-2">{refs.map((r,i)=><button type="button" key={i} aria-pressed={i===selected} onClick={()=>{setSelected(i);setApproved(false)}} className="w-28 rounded-lg border p-1 text-xs aria-pressed:ring-2 aria-pressed:ring-primary"><img src={r.src} alt="" className="h-16 w-full object-contain"/>{r.name}</button>)}</div> : <p className="text-sm">Generate a sample, attach a photo, or add a reference before continuing.</p>}
    <div className="grid gap-1 text-sm"><div>Packaging: {brief.packaging}</div><div>Camera: {ANGLE_BY_FOOD[brief.foodType]==='horizontal'?'Straight-on side view':'Overhead'}</div><div>Version 1 · Plain packaging, no printed logos or text.</div></div>
    <details className="text-sm"><summary className="cursor-pointer font-semibold">Reusable style prompt · preview</summary><pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-xs">{style}</pre></details>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)} disabled={!choice}/>I checked the selected reference and packaging description.</label>
    <button type="button" className={action} disabled={!choice||!approved} onClick={confirm}>Save Restaurant Style Locally</button>
    <p className="text-xs text-text-secondary">Local review: this template is assembled from verified inputs, not an AI analysis of the photo. Saving does not publish a restaurant.</p>
    {error&&<p role="alert">{error}</p>}
  </section>
}
