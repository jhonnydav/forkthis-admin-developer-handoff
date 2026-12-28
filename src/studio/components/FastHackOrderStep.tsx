import { useEffect, useId, useRef, useState } from 'react'
import { Plus, Sparkle, Trash } from '@/theme/AdminGlyphs'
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
    <div className="rounded-xl border border-border-default bg-background-warm p-3 sm:p-4"><div className="mb-3 flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-button text-on-accent-button text-xs font-bold">01</span><div><h3 className="text-sm font-bold text-brand-navy">What to order</h3><p className="text-xs text-text-secondary">The menu item to ask for first.</p></div></div><Field label="Order name" htmlFor={id + '-name'} required>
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
type UsualNutrientKey = 'usualCalories' | 'usualProtein' | 'usualCarbs' | 'usualFat' | 'usualFiber'
type ComparisonRow = { label: string; unit: string; current?: number; usual?: number; key: UsualNutrientKey; required?: boolean }

export function FastHackComparisonStep({ draft, totals, macroReady, onOrder, fullComparison = false, currentName='This Fast Hack', benefits, onBenefits }: {
  draft: OrderDraft; totals: { calories: number; protein_g: number; carbs_g?: number; fat_g?:number; fiber_g?:number }; fullComparison?: boolean; macroReady: boolean; currentName?:string; onOrder: (patch: Partial<OrderDraft>) => void
  benefits?: CardBenefitsDraft; onBenefits?: (next: CardBenefitsDraft) => void
}) {
  const id = useId()
  const existing = savedOrder(draft).comparison
  const hasInput = [draft.usualName,draft.usualCalories,draft.usualProtein,draft.usualCarbs,draft.usualFat,draft.usualFiber].some(value=>value.trim())
  const rows: ComparisonRow[] = [
    {label:'Calories',unit:'kcal',key:'usualCalories',required:true,current:macroReady?totals.calories:undefined,usual:existing?.calories},
    {label:'Protein',unit:'g',key:'usualProtein',required:true,current:macroReady?totals.protein_g:undefined,usual:existing?.protein_g},
    ...(fullComparison ? [
      {label:'Carbs',unit:'g',key:'usualCarbs' as const,current:macroReady?totals.carbs_g:undefined,usual:existing?.carbs_g},
      {label:'Fat',unit:'g',key:'usualFat' as const,current:macroReady?totals.fat_g:undefined,usual:existing?.fat_g},
      {label:'Fiber',unit:'g',key:'usualFiber' as const,current:macroReady?totals.fiber_g:undefined,usual:existing?.fiber_g},
    ] : []),
  ]
  const valid = (value: number | undefined): value is number => value != null && Number.isFinite(value)
  const [includeOptional,setIncludeOptional] = useState(false)
  const shown = rows.filter(row => (STUDIO_DEMO && includeOptional) || row.required || valid(row.current) || valid(row.usual) || (STUDIO_DEMO && draft[row.key].trim()))
  const omitted = rows.filter(row => !shown.includes(row))
  const comparable = shown.filter(row => valid(row.current) && valid(row.usual))
  const signature = JSON.stringify([currentName,existing,rows])
  const [previewSignature,setPreviewSignature] = useState('')
  const previewReady = previewSignature===signature
  const inputLabel = (row: ComparisonRow) => row.required ? `Usual order ${row.label.toLowerCase()} (${row.unit})` : `${row.label} (${row.unit})`
  const baselineInput = (row: ComparisonRow) => <Input aria-label={inputLabel(row)} aria-describedby={id+'-nutrition-hint'} className="min-w-0 appearance-none px-1.5 text-xs tabular-nums sm:px-2.5 sm:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" type="number" min="0" max={row.key==='usualCalories'?'10000':'1000'} step="any" placeholder="—" value={draft[row.key]} onChange={event=>onOrder({[row.key]:event.target.value})} />
  const display = (value: number | undefined, unit: string) => valid(value) ? formatNutritionValue(value,unit) : <span className="text-xs text-text-secondary" title="Not available">—<span className="sr-only">Not available</span></span>

  return <div className="space-y-4">
    <header className="border-b border-border-divider pb-3">
      <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">03 · Comparison</p>
      <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Compared to the usual</h2>
      <p className="mt-1 text-sm text-text-secondary">Show how your Fast Hack changes the same serving of a usual order.</p>
    </header>
    <div className="grid min-w-0 items-stretch gap-3 md:grid-cols-2" aria-label="Orders being compared">
      <section className="min-w-0 rounded-xl border border-border-default p-3 sm:p-4" aria-label="Usual order">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-text-secondary">01 · Usual order</p>
        <Field label="Usual order name" htmlFor={id+'-name'}><Input id={id+'-name'} maxLength={120} value={draft.usualName} placeholder="e.g., Regular chicken bowl" onChange={e=>onOrder({usualName:e.target.value})}/></Field>
        <p className="mt-2 text-xs text-text-secondary">Use the restaurant’s published nutrition for the same serving.</p>
      </section>
      <section className="min-w-0 rounded-xl border border-accent bg-accent-soft p-3 sm:p-4" aria-label="Fast Hack">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-accent-ink">02 · Fast Hack</p>
        <p className="break-words text-base font-bold text-brand-navy">{currentName||'This Fast Hack'}</p>
        <p className="mt-2 text-xs text-text-secondary">{macroReady?'Nutrition comes from your calculated ingredients in Details.':'Return to Details to calculate the edited order’s macros.'}</p>
      </section>
    </div>
    <section className="min-w-0 rounded-xl border border-border-default" aria-label="Nutrition breakdown">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-3 sm:px-4">
        <h3 className="text-base font-bold text-brand-navy">Nutrition per serving</h3>
        <span className="text-xs text-text-secondary">Change = hack − usual</span>
      </div>
      <p id={id+'-nutrition-hint'} className="px-3 pb-3 text-xs text-text-secondary sm:px-4">Enter the usual order name, calories and protein together, or leave them blank. Unknown values stay blank; a dash means unavailable.</p>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <caption className="sr-only">Nutrition breakdown per serving</caption>
          <colgroup><col style={{width:'24%'}}/><col style={{width:'28%'}}/><col style={{width:'24%'}}/><col style={{width:'24%'}}/></colgroup>
          <thead><tr>{['Nutrient','Usual','Fast Hack','Change'].map(col=><th key={col} scope="col" className="break-words bg-background-warm px-1.5 py-2 text-[11px] font-semibold text-text-secondary sm:px-3">{col}</th>)}</tr></thead>
          <tbody>{shown.map(row=><tr key={row.label} className="border-t border-border-divider">
            <th scope="row" className="break-words px-1.5 py-2 font-semibold text-brand-navy sm:px-3">{row.label}<span className="block text-[10px] font-normal text-text-secondary">{row.unit}</span></th>
            <td className="px-1.5 py-2 text-text-primary sm:px-3">{row.required || STUDIO_DEMO ? baselineInput(row) : display(row.usual,row.unit)}</td>
            <td className="break-words px-1.5 py-2 font-semibold tabular-nums text-brand-navy sm:px-3">{display(row.current,row.unit)}</td>
            <td className="break-words px-1.5 py-2 font-semibold tabular-nums text-brand-navy sm:px-3">{valid(row.current)&&valid(row.usual)?difference(row.current,row.usual,row.unit).text:<span className="text-xs font-normal text-text-secondary" title="Not comparable">—<span className="sr-only">Not comparable</span></span>}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {STUDIO_DEMO && fullComparison && omitted.length>0 && <div className="border-t border-border-divider px-3 py-2 sm:px-4"><Button variant="secondary" className="min-h-11" onClick={()=>setIncludeOptional(true)}><Plus size={14}/> Add optional nutrients</Button></div>}
      {hasInput&&!existing&&<p className="border-t border-border-divider px-3 py-2 text-xs font-medium text-status-review-text sm:px-4">Complete the usual order details with valid values to see the comparison.</p>}
      <p className="border-t border-border-divider px-3 py-3 text-xs text-text-secondary sm:px-4">{fullComparison && (STUDIO_DEMO?'Extra usual-order nutrients are stored locally only. ':'The service supports usual-order calories and protein. ')}Changes are arithmetic, not health claims.</p>
    </section>
    {(fullComparison || (benefits && onBenefits)) && <section className="space-y-3 rounded-xl border border-border-default p-3 sm:p-4" aria-label="Explain the changes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-base font-bold text-brand-navy">Editorial notes</h3><p className="mt-0.5 text-xs text-text-secondary">Explain the actual changes in a few clear, editable points.</p></div>
        {fullComparison && <Button className="min-h-11 whitespace-nowrap" disabled={!STUDIO_DEMO||!comparable.length} variant="secondary" onClick={()=>setPreviewSignature(signature)}><Sparkle size={15}/> Generate explanation</Button>}
      </div>
      {fullComparison && previewReady && comparable.length>0 && <div data-testid="comparison-explanation" className="space-y-1.5 rounded-lg bg-background-warm p-3" role="status"><p className="text-xs font-semibold text-accent-ink">Demo explanation · not a live AI result</p><p className="text-sm text-brand-navy">{comparable.map(row=>`${row.label}: ${difference(row.current,row.usual,row.unit).detail}`).join('; ')}.</p><p className="text-xs text-text-secondary">Review before using; no claims about ingredients or missing nutrients were inferred.</p></div>}
      {fullComparison && !STUDIO_DEMO && <p className="text-xs text-text-secondary">Live AI requires a configured provider.</p>}
      {benefits && onBenefits && <CardBenefitsFields compact value={benefits} onChange={onBenefits}/>}
    </section>}
  </div>
}

export type CardBenefitsDraft = { reasons: string; benefits: string }
export const emptyBenefits: CardBenefitsDraft = { reasons: '', benefits: '' }
export const benefitLines = (value: string): string[] => value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean)

export function CardBenefitsFields({ value, onChange, compact = false }: { value: CardBenefitsDraft; onChange: (next: CardBenefitsDraft) => void; compact?: boolean }) {
  function list(key: keyof CardBenefitsDraft, title: string, numbered: boolean) {
    const items = value[key] ? value[key].split('\n') : ['']
    return <fieldset className={compact?"min-w-0 space-y-2":"min-w-0 space-y-2 rounded-xl border border-border-default p-4"}>
      <legend className="px-1 text-sm font-bold text-brand-navy">{title}</legend>
      {items.map((item, index) => <div key={index} className="flex items-center gap-2">
        <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{numbered ? index + 1 : '✓'}</span>
        {compact ? <Textarea aria-label={`${title} ${index + 1}`} rows={2} className="min-h-12 min-w-0 resize-y text-sm" value={item} maxLength={280} onChange={event => { const next = [...items]; next[index] = event.target.value.replace(/\r?\n/g,' '); onChange({ ...value, [key]: next.join('\n') }) }}/> : <Input aria-label={`${title} ${index + 1}`} value={item} maxLength={280} onChange={event => { const next = [...items]; next[index] = event.target.value; onChange({ ...value, [key]: next.join('\n') }) }} />}
        {items.length > 1 && <Button variant="ghost" aria-label={`Remove ${title} ${index + 1}`} onClick={() => onChange({ ...value, [key]: items.filter((_, i) => i !== index).join('\n') })}><Trash size={16} /></Button>}
      </div>)}
      <Button variant="secondary" onClick={() => onChange({ ...value, [key]: [...items, ''].join('\n') })}><Plus size={14} /> Add item</Button>
    </fieldset>
  }
  return <div className="space-y-3">{!compact && <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold text-brand-navy">Benefits</h2><div className="flex items-center gap-2"><span className="text-xs text-text-secondary">AI suggestions require a configured provider.</span><Button variant="secondary" disabled>Use AI</Button></div></div>}
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">{list('reasons', 'Why it works', true)}{list('benefits', 'Gold benefits', false)}</div>
  </div>
}
