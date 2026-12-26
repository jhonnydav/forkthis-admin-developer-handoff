import { useEffect, useId, useRef, useState } from 'react'
import { CheckCircle, Plus, Sparkle, Trash } from '@/theme/AdminGlyphs'
import { STUDIO_DEMO } from '../demoApi'
import { Button, Field, Input, Textarea } from '@/components/ui'
import { formatNutritionValue } from '@/lib/nutritionCheck'
import type { FastHackOrder } from '../types'

export type OrderDraft = Omit<FastHackOrder, 'comparison'> & { usualName: string; usualCalories: string; usualProtein: string; usualCarbs: string; usualFat: string; usualFiber: string }

export function orderDraft(saved?: FastHackOrder | null, legacyTitle = ''): OrderDraft {
  return {
    order_name: saved?.order_name ?? legacyTitle,
    additions: [...(saved?.additions ?? [])],
    removals: [...(saved?.removals ?? [])],
    order_tip: saved?.order_tip ?? '',
    usualName: saved?.comparison?.name ?? '',
    usualCalories: saved?.comparison ? String(saved.comparison.calories) : '',
    usualProtein: saved?.comparison ? String(saved.comparison.protein_g) : '',
    usualCarbs: saved?.comparison?.carbs_g == null ? '' : String(saved.comparison.carbs_g),
    usualFat: saved?.comparison?.fat_g == null ? '' : String(saved.comparison.fat_g),
    usualFiber: saved?.comparison?.fiber_g == null ? '' : String(saved.comparison.fiber_g),
  }
}

export function comparisonError(draft: OrderDraft): string | null {
  const values = [draft.usualName, draft.usualCalories, draft.usualProtein].map(value => value.trim())
  const extras = STUDIO_DEMO ? [draft.usualCarbs, draft.usualFat, draft.usualFiber].map(value=>value.trim()) : []
  if (!values.some(Boolean) && !extras.some(Boolean)) return null
  if (!values.every(Boolean)) return 'Enter the usual order name, calories, and protein, or leave all three blank.'
  const calories = Number(values[1])
  const protein = Number(values[2])
  if (!Number.isFinite(calories) || !Number.isFinite(protein) || calories < 0 || calories > 10000 || protein < 0 || protein > 1000) {
    return 'Enter valid calories (0–10,000 kcal) and protein (0–1,000 g).'
  }
  if (extras.some(value=>value && (!Number.isFinite(Number(value)) || Number(value)<0 || Number(value)>1000))) {
    return 'Enter optional usual-order nutrients between 0 and 1,000 g.'
  }
  return null
}

export function savedOrder(draft: OrderDraft): FastHackOrder {
  return {
    order_name: draft.order_name.trim(),
    additions: draft.additions.map(item => item.trim()).filter(Boolean),
    removals: draft.removals.map(item => item.trim()).filter(Boolean),
    order_tip: draft.order_tip.trim(),
    ...(draft.usualName.trim() && !comparisonError(draft)
      ? { comparison: { name: draft.usualName.trim(), calories: Number(draft.usualCalories), protein_g: Number(draft.usualProtein),
        ...(STUDIO_DEMO && draft.usualCarbs.trim() ? { carbs_g: Number(draft.usualCarbs) } : {}),
        ...(STUDIO_DEMO && draft.usualFat.trim() ? { fat_g: Number(draft.usualFat) } : {}),
        ...(STUDIO_DEMO && draft.usualFiber.trim() ? { fiber_g: Number(draft.usualFiber) } : {}),
      } }
      : {}),
  }
}

export function FastHackOrderStep({ draft, steps, onOrder, onSteps }: {
  draft: OrderDraft
  steps: string[]
  onOrder: (patch: Partial<OrderDraft>) => void
  onSteps: (steps: string[]) => void
}) {
  const id = useId()
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    if (!focusNext.current) return
    document.getElementById(focusNext.current)?.focus()
    focusNext.current = null
  }, [draft.additions.length, draft.removals.length, steps.length])
  function modList(key: 'additions' | 'removals') {
    const add = key === 'additions'
    const name = add ? 'Add' : 'Remove'
    return <div className="min-w-0 space-y-2.5 rounded-xl border border-border-default bg-white p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-brand-navy">{add ? 'Add' : 'Remove'}</h3><span className="rounded-full bg-background-warm px-2 py-1 text-[11px] font-semibold text-text-secondary">{draft[key].filter(Boolean).length} {draft[key].filter(Boolean).length===1?'item':'items'}</span></div>
      {!draft[key].length && <p className="text-xs text-text-secondary">{add?'Include extras or substitutions.':'Leave out unwanted ingredients.'}</p>}
      {draft[key].map((item, index) => <div key={index} className="flex items-center gap-2">
        <Input id={id + '-' + key + '-' + index} className="min-w-0" aria-label={name + ' item ' + (index + 1)} value={item} placeholder={add ? 'e.g., black beans' : 'e.g., sour cream'} maxLength={120}
          onChange={event => onOrder({ [key]: draft[key].map((value, i) => i === index ? event.target.value : value) })} />
        <Button className="size-11 min-h-11 p-0" variant="ghost" aria-label={'Delete ' + (add ? 'addition ' : 'removal ') + (index + 1)} onClick={() => onOrder({ [key]: draft[key].filter((_, i) => i !== index) })}><Trash size={16} /></Button>
      </div>)}
      <Button className="min-h-11 w-full" variant="secondary" onClick={() => { focusNext.current = id + '-' + key + '-' + draft[key].length; onOrder({ [key]: [...draft[key], ''] }); }} disabled={draft[key].length >= 20} aria-label={add ? 'Add modification to include' : 'Remove modification from the usual order'}><Plus size={14} />{add?'Add item':'Add removal'}</Button>
    </div>
  }
  return <div className="space-y-4">
    <header className="border-b border-border-divider pb-3">
      <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">02 · Order</p>
      <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Start your order</h2>
      <p className="mt-1 text-sm text-text-secondary">Name the order and show exactly what to ask for.</p>
    </header>
    <div className="rounded-xl border border-border-default bg-background-warm p-3 sm:p-4"><div className="mb-3 flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-brand-navy text-xs font-bold">01</span><div><h3 className="text-sm font-bold text-brand-navy">What to order</h3><p className="text-xs text-text-secondary">The menu item to ask for first.</p></div></div><Field label="Order name" htmlFor={id + '-name'} required>
      <Input id={id + '-name'} value={draft.order_name} maxLength={120} placeholder="e.g., Chicken burrito bowl" onChange={e => onOrder({ order_name: e.target.value })} />
    </Field></div>
    <div className="space-y-2.5"><div className="flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-ink text-xs font-bold">02</span><div><h3 className="text-sm font-bold text-brand-navy">Customizations</h3><p className="text-xs text-text-secondary">Optional changes to the usual order.</p></div></div><div className="grid min-w-0 gap-3 sm:grid-cols-2">{modList('additions')}{modList('removals')}</div></div>
    <div className="space-y-2 rounded-xl border border-border-default p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-ink text-xs font-bold">03</span><h3 className="text-sm font-bold text-brand-navy">More instructions</h3></div><span className="text-xs tabular-nums text-text-secondary">{steps.filter(step=>step.trim()).length} entered</span></div>
      <p className="text-xs text-text-secondary">Write the order the way someone would say it at the counter.</p>
      {steps.map((step, index) => <div className="flex min-w-0 items-start gap-2" key={index}>
        <span aria-hidden="true" className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-background-warm text-xs font-semibold text-primary">{index+1}</span><Textarea rows={2} className="min-h-12 min-w-0 flex-1 resize-y text-sm" id={id + '-instruction-' + index} aria-label={'Order instruction ' + (index + 1)} value={step} placeholder="e.g., Ask for dressing on the side" maxLength={280}
          onChange={e => onSteps(steps.map((v, i) => i === index ? e.target.value : v))} />
        {steps.length > 1 && <Button className="size-11 min-h-11 p-0" variant="ghost" aria-label={'Remove order instruction ' + (index + 1)} onClick={() => onSteps(steps.filter((_, i) => i !== index))}><Trash size={16} /></Button>}
      </div>)}
      <Button className="min-h-11" variant="secondary" onClick={() => { focusNext.current = id + '-instruction-' + steps.length; onSteps([...steps, '']); }} disabled={steps.length >= 30}><Plus size={14} /> Add instruction</Button>
    </div>
    {draft.order_tip && <Field label="Previous order tip" htmlFor={id + '-tip'} hint="Saved from an earlier version. Move this into More instructions if needed.">
      <Textarea id={id + '-tip'} rows={2} maxLength={280} value={draft.order_tip} onChange={e => onOrder({ order_tip: e.target.value })} placeholder="e.g., Ask for the sauce separately." />
    </Field>}
  </div>
}

/** Exact direction from the entered serving values; no percentages at zero
 * baselines, no inferred benefits from missing or unsupported nutrients. */
function difference(actual:number|undefined,baseline:number|undefined,unit:string){
  if(actual==null||baseline==null||!Number.isFinite(actual)||!Number.isFinite(baseline))return {text:'Not comparable',detail:'Both readings are required.'}
  const raw=actual-baseline,rounded=Math.round(Math.abs(raw)*10)/10
  if(raw===0)return {text:formatNutritionValue(0,unit),detail:'No difference'}
  const amount=formatNutritionValue(rounded===0?'<0.1':rounded,unit)
  return {text:`${raw<0?'−':'+'}${amount}`,detail:`${amount} ${raw<0?'less':'more'} than the usual order`}
}
function ComparisonMeasure({label,unit,current,usual}:{label:string;unit:string;current:number|undefined;usual:number|undefined}){
  const change=difference(current,usual,unit)
  const display=(value:number|undefined)=>value==null?'Not available':formatNutritionValue(value,unit)
  return <section aria-label={`${label} comparison`} className="min-w-0 rounded-xl border border-border-default bg-surface-card p-3 sm:p-4">
    <h3 className="text-sm font-bold text-brand-navy">{label}</h3>
    <dl className="mt-3 grid grid-cols-2 divide-x divide-border-divider rounded-lg bg-background-warm p-2.5"><div className="min-w-0 pr-2"><dt className="text-xs text-text-secondary">This Fast Hack</dt><dd className={`mt-1 break-words font-bold tabular-nums text-brand-navy ${current==null?'text-xs':'text-xl'}`}>{display(current)}</dd></div><div className="min-w-0 pl-2.5"><dt className="text-xs text-text-secondary">Usual order</dt><dd className={`mt-1 break-words font-bold tabular-nums text-brand-navy ${usual==null?'text-xs':'text-xl'}`}>{display(usual)}</dd></div></dl>
    <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="text-sm font-bold tabular-nums text-brand-navy">{change.text}</span><span className="text-xs text-text-secondary">{change.detail}</span></div>
  </section>
}

export function FastHackComparisonStep({ draft, totals, macroReady, onOrder, fullComparison = false, currentName='This Fast Hack' }: {
  draft: OrderDraft; totals: { calories: number; protein_g: number; carbs_g?: number; fat_g?:number; fiber_g?:number }; fullComparison?: boolean; macroReady: boolean; currentName?:string; onOrder: (patch: Partial<OrderDraft>) => void
}) {
  const id = useId()
  const existing = savedOrder(draft).comparison
  const hasInput=[draft.usualName,draft.usualCalories,draft.usualProtein,draft.usualCarbs,draft.usualFat,draft.usualFiber].some(value=>value.trim())
  const currentCalories=macroReady?totals.calories:undefined,currentProtein=macroReady?totals.protein_g:undefined
  const rows = [
    {label:'Calories',unit:'kcal',current:currentCalories,usual:existing?.calories},
    {label:'Protein',unit:'g',current:currentProtein,usual:existing?.protein_g},
    {label:'Carbs',unit:'g',current:macroReady?totals.carbs_g:undefined,usual:existing?.carbs_g},
    {label:'Fat',unit:'g',current:macroReady?totals.fat_g:undefined,usual:existing?.fat_g},
    {label:'Fiber',unit:'g',current:macroReady?totals.fiber_g:undefined,usual:existing?.fiber_g},
    {label:'Sodium',unit:'mg',current:undefined,usual:undefined},
    {label:'Sugar',unit:'g',current:undefined,usual:undefined},
  ]
  const comparable=rows.filter(row=>row.current!=null&&row.usual!=null&&Number.isFinite(row.current)&&Number.isFinite(row.usual))
  const signature=JSON.stringify([currentName,existing,rows])
  const [previewSignature,setPreviewSignature]=useState('')
  const previewReady=previewSignature===signature
  return <div className="space-y-4">
    <header className="border-b border-border-divider pb-3">
      <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">03 · Comparison</p>
      <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Compared to the usual</h2>
      <p className="mt-1 text-sm text-text-secondary">Compare the edited order with the restaurant’s usual order for the same serving.</p>
    </header>
    <div className="grid min-w-0 grid-cols-1 items-stretch gap-3 sm:grid-cols-2"><section className="min-w-0 space-y-3 rounded-xl border border-border-default bg-background-warm p-3 sm:p-4"><div><p className="text-xs font-semibold text-text-secondary">Your edited order</p><p className="mt-1 break-words text-base font-bold text-brand-navy">{currentName||'This Fast Hack'}</p></div><p className="text-xs text-text-secondary">Nutrition is taken from the calculated ingredients in Details, not invented by AI.</p><div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-surface-card p-2.5"><p className="text-[11px] text-text-secondary">Calories</p><p className="mt-1 text-base font-bold text-brand-navy">{currentCalories==null?'—':formatNutritionValue(currentCalories,'kcal')}</p></div><div className="rounded-lg bg-surface-card p-2.5"><p className="text-[11px] text-text-secondary">Protein</p><p className="mt-1 text-base font-bold text-brand-navy">{currentProtein==null?'—':`${currentProtein}g`}</p></div></div>{!macroReady&&<p className="text-xs font-medium text-status-review-text">Return to Details to calculate the edited order’s macros.</p>}</section>
    <section className="min-w-0 space-y-3 rounded-xl border border-border-default p-3 sm:p-4"><h3 className="text-sm font-bold text-brand-navy">Usual order details</h3><Field label="Usual order name" htmlFor={id + '-name'}><Input id={id + '-name'} maxLength={120} value={draft.usualName} placeholder="e.g., Regular chicken burrito" onChange={e => onOrder({ usualName: e.target.value })} /></Field>
    <div className="grid min-w-0 grid-cols-2 items-end gap-2">
      <Field label="Usual order calories (kcal)" htmlFor={id + '-kcal'}><Input id={id + '-kcal'} type="number" min="0" max="10000" step="any" value={draft.usualCalories} onChange={e => onOrder({ usualCalories: e.target.value })} /></Field>
      <Field label="Usual order protein (g)" htmlFor={id + '-protein'}><Input id={id + '-protein'} type="number" min="0" max="1000" step="any" value={draft.usualProtein} onChange={e => onOrder({ usualProtein: e.target.value })} /></Field>
    </div>
    <p className="text-xs text-text-secondary">Use published nutrition for the same serving. Enter all three fields or leave them blank.</p>
    {STUDIO_DEMO && fullComparison && <details className="rounded-lg border border-border-default p-2.5">
      <summary className="cursor-pointer rounded text-xs font-semibold text-brand-navy">Additional verified nutrients (optional)</summary>
      <p className="my-2 text-xs text-text-secondary">Additional metrics are stored in this browser; leave unknown values blank.</p>
      <div className="grid grid-cols-2 gap-2">{([['usualCarbs','Carbs'],['usualFat','Fat'],['usualFiber','Fiber']] as const).map(([key,label])=><Field key={key} label={label+' (g)'} htmlFor={id+'-'+key}><Input id={id+'-'+key} type="number" min="0" max="1000" step="any" value={draft[key]} onChange={e=>onOrder({[key]:e.target.value})}/></Field>)}</div>
    </details>}</section></div>
    <section aria-label="Comparison summary" className="space-y-2"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-base font-bold text-brand-navy">Comparison summary</h3><span className="text-xs text-text-secondary">Change vs usual</span></div>
      {hasInput&&!existing&&<p className="rounded-lg bg-background-warm p-2.5 text-xs text-text-secondary">Complete the usual order details with valid values to see the comparison.</p>}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"><ComparisonMeasure label="Calories" unit="kcal" current={currentCalories} usual={existing?.calories}/><ComparisonMeasure label="Protein" unit="g" current={currentProtein} usual={existing?.protein_g}/></div>
    </section>
    {fullComparison && <section className="overflow-hidden rounded-xl border border-border-default" aria-label="Nutrition breakdown">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-divider px-3 py-3 sm:px-4"><div><h3 className="text-sm font-bold text-brand-navy">Nutrition breakdown per serving</h3><p className="mt-0.5 text-xs text-text-secondary">{comparable.length} of {rows.length} nutrients comparable</p></div><span className="text-xs font-semibold text-text-secondary">Change = hack − usual</span></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-xs sm:text-sm"><caption className="sr-only">Nutrition breakdown per serving</caption><thead><tr>{["Nutrient","This Fast Hack","Usual order","Change"].map(col=><th key={col} scope="col" className="bg-background-warm px-2.5 py-2 text-[11px] font-semibold text-text-secondary">{col}</th>)}</tr></thead><tbody>{rows.map(({label,unit,current,usual})=><tr key={label} className="border-t border-border-divider"><th scope="row" className="px-2.5 py-3 font-semibold text-brand-navy">{label}</th><td className="px-2.5 py-3 tabular-nums text-text-primary">{current == null ? "Not available" : formatNutritionValue(current,unit)}</td><td className="px-2.5 py-3 tabular-nums text-text-primary">{usual == null ? "Not available" : formatNutritionValue(usual,unit)}</td><td className="px-2.5 py-3 font-semibold tabular-nums text-brand-navy">{difference(current,usual,unit).text}</td></tr>)}</tbody></table></div>
      <p className="border-t border-border-divider px-3 py-3 text-xs text-text-secondary">{STUDIO_DEMO?'Extra usual-order nutrients are stored locally only. ':'The service supports usual-order calories and protein. '}Missing readings are unavailable, not zero. Changes are arithmetic, not health claims.</p>
    </section>}
    {fullComparison && <section className="space-y-3 rounded-xl border border-border-default bg-background-warm p-3 sm:p-4" aria-label="AI comparison explanation">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-brand-navy"><Sparkle size={19} aria-hidden="true"/></span><div><h3 className="text-sm font-bold text-brand-navy">Explain the changes</h3><p className="mt-0.5 text-xs text-text-secondary">{STUDIO_DEMO?'AI preview · simulated from verified entries only.':'Live AI requires a configured provider.'}</p></div></div>
        <Button className="min-h-11 whitespace-nowrap" disabled={!STUDIO_DEMO||!comparable.length} variant="secondary" onClick={()=>setPreviewSignature(signature)}><Sparkle size={15}/> Generate explanation</Button>
      </div>
      {previewReady && comparable.length>0 ? <div data-testid="comparison-explanation" className="space-y-2 rounded-lg bg-surface-card p-3" role="status"><p className="text-xs font-semibold text-accent-ink">Demo explanation · not a live AI result</p><p className="text-sm text-brand-navy">{currentName||'This Fast Hack'} compared with {existing?.name}: </p><ul className="space-y-2">{comparable.map(row=><li key={row.label} className="flex gap-2 text-sm"><CheckCircle className="mt-0.5 shrink-0 text-brand-navy" size={16}/><span><strong>{row.label}: </strong>{difference(row.current,row.usual,row.unit).detail}.</span></li>)}</ul><p className="text-xs text-text-secondary">No claims about ingredients or unavailable nutrients were inferred. Review before using.</p></div> : <p className="text-xs text-text-secondary">{!comparable.length?'Enter and verify both orders before generating an explanation.':'Ready to explain the recorded differences. Changes to values require regenerating.'}</p>}
    </section>}
  </div>
}

export type CardBenefitsDraft = { reasons: string; benefits: string }
export const emptyBenefits: CardBenefitsDraft = { reasons: '', benefits: '' }
export const benefitLines = (value: string): string[] => value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean)

export function CardBenefitsFields({ value, onChange }: { value: CardBenefitsDraft; onChange: (next: CardBenefitsDraft) => void }) {
  function list(key: keyof CardBenefitsDraft, title: string, numbered: boolean) {
    const items = value[key] ? value[key].split('\n') : ['']
    return <fieldset className="min-w-0 space-y-2 rounded-xl border border-border-default p-4">
      <legend className="px-1 text-sm font-bold text-brand-navy">{title}</legend>
      {items.map((item, index) => <div key={index} className="flex items-center gap-2">
        <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{numbered ? index + 1 : '✓'}</span>
        <Input aria-label={`${title} ${index + 1}`} value={item} maxLength={280} onChange={event => { const next = [...items]; next[index] = event.target.value; onChange({ ...value, [key]: next.join('\n') }) }} />
        {items.length > 1 && <Button variant="ghost" aria-label={`Remove ${title} ${index + 1}`} onClick={() => onChange({ ...value, [key]: items.filter((_, i) => i !== index).join('\n') })}><Trash size={16} /></Button>}
      </div>)}
      <Button variant="secondary" onClick={() => onChange({ ...value, [key]: [...items, ''].join('\n') })}><Plus size={14} /> Add item</Button>
    </fieldset>
  }
  return <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold text-brand-navy">Benefits</h2><div className="flex items-center gap-2"><span className="text-xs text-text-secondary">AI suggestions require a configured provider.</span><Button variant="secondary" disabled>Use AI</Button></div></div>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">{list('reasons', 'Why it works', true)}{list('benefits', 'Gold benefits', false)}</div>
  </div>
}
