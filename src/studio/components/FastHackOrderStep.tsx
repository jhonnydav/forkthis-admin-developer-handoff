import { useEffect, useId, useRef } from 'react'
import { Plus, Trash } from '@phosphor-icons/react'
import { Button, Field, Input, Textarea } from '@/components/ui'
import type { FastHackOrder } from '../types'

export type OrderDraft = Omit<FastHackOrder, 'comparison'> & { usualName: string; usualCalories: string; usualProtein: string }

export function orderDraft(saved?: FastHackOrder | null, legacyTitle = ''): OrderDraft {
  return {
    order_name: saved?.order_name ?? legacyTitle,
    additions: [...(saved?.additions ?? [])],
    removals: [...(saved?.removals ?? [])],
    order_tip: saved?.order_tip ?? '',
    usualName: saved?.comparison?.name ?? '',
    usualCalories: saved?.comparison ? String(saved.comparison.calories) : '',
    usualProtein: saved?.comparison ? String(saved.comparison.protein_g) : '',
  }
}

export function comparisonError(draft: OrderDraft): string | null {
  const values = [draft.usualName, draft.usualCalories, draft.usualProtein].map(value => value.trim())
  if (!values.some(Boolean)) return null
  if (!values.every(Boolean)) return 'Enter the usual order name, calories, and protein, or leave all three blank.'
  const calories = Number(values[1])
  const protein = Number(values[2])
  if (!Number.isFinite(calories) || !Number.isFinite(protein) || calories < 0 || calories > 10000 || protein < 0 || protein > 1000) {
    return 'Enter valid calories (0–10,000 kcal) and protein (0–1,000 g).'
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
      ? { comparison: { name: draft.usualName.trim(), calories: Number(draft.usualCalories), protein_g: Number(draft.usualProtein) } }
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
    return <div className="min-w-0 space-y-2 rounded-xl border border-border-default bg-white p-3">
      <h3 className="text-sm font-bold text-brand-navy">{add ? 'Add' : 'Remove'}</h3>
      {draft[key].map((item, index) => <div key={index} className="flex items-center gap-2">
        <Input id={id + '-' + key + '-' + index} className="min-w-0" aria-label={name + ' item ' + (index + 1)} value={item} placeholder={add ? 'e.g., black beans' : 'e.g., sour cream'} maxLength={120}
          onChange={event => onOrder({ [key]: draft[key].map((value, i) => i === index ? event.target.value : value) })} />
        <Button variant="ghost" aria-label={'Delete ' + (add ? 'addition ' : 'removal ') + (index + 1)} onClick={() => onOrder({ [key]: draft[key].filter((_, i) => i !== index) })}><Trash size={16} /></Button>
      </div>)}
      <Button variant="secondary" onClick={() => { focusNext.current = id + '-' + key + '-' + draft[key].length; onOrder({ [key]: [...draft[key], ''] }); }} disabled={draft[key].length >= 20} aria-label={add ? 'Add modification to include' : 'Remove modification from the usual order'}><Plus size={14} />{name}</Button>
    </div>
  }
  return <div className="space-y-5">
    <header className="border-b border-border-divider pb-4">
      <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">02 · Order</p>
      <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Start your order</h2>
      <p className="mt-1 text-sm text-text-secondary">Name the order and show exactly what to ask for.</p>
    </header>
    <Field label="Order name" htmlFor={id + '-name'} required>
      <Input id={id + '-name'} value={draft.order_name} maxLength={120} placeholder="e.g., Chicken burrito bowl" onChange={e => onOrder({ order_name: e.target.value })} />
    </Field>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">{modList('additions')}{modList('removals')}</div>
    <div className="space-y-2">
      <h3 className="text-sm font-bold text-brand-navy">More instructions</h3>
      <p className="text-xs text-text-secondary">Write the order the way someone would say it at the counter.</p>
      {steps.map((step, index) => <div className="flex items-center gap-2" key={index}>
        <Input id={id + '-instruction-' + index} aria-label={'Order instruction ' + (index + 1)} value={step} placeholder="e.g., Ask for dressing on the side" maxLength={280}
          onChange={e => onSteps(steps.map((v, i) => i === index ? e.target.value : v))} />
        {steps.length > 1 && <Button variant="ghost" aria-label={'Remove order instruction ' + (index + 1)} onClick={() => onSteps(steps.filter((_, i) => i !== index))}><Trash size={16} /></Button>}
      </div>)}
      <Button variant="secondary" onClick={() => { focusNext.current = id + '-instruction-' + steps.length; onSteps([...steps, '']); }} disabled={steps.length >= 30}><Plus size={14} /> Add instruction</Button>
    </div>
    {draft.order_tip && <Field label="Previous order tip" htmlFor={id + '-tip'} hint="Saved from an earlier version. Move this into More instructions if needed.">
      <Textarea id={id + '-tip'} rows={2} maxLength={280} value={draft.order_tip} onChange={e => onOrder({ order_tip: e.target.value })} placeholder="e.g., Ask for the sauce separately." />
    </Field>}
  </div>
}

function difference(actual: number, baseline: number, unit: string, equal: string, nutrient = '') {
  const delta = Math.round((actual - baseline) * 10) / 10
  if (delta === 0) return equal
  return Math.abs(delta) + ' ' + unit + (delta > 0 ? ' more' : ' less') + nutrient
}

export function FastHackComparisonStep({ draft, totals, macroReady, onOrder, fullComparison = false }: {
  draft: OrderDraft; totals: { calories: number; protein_g: number; carbs_g?: number; fat_g?:number; fiber_g?:number }; fullComparison?: boolean; macroReady: boolean; onOrder: (patch: Partial<OrderDraft>) => void
}) {
  const id = useId()
  const existing = savedOrder(draft).comparison
  return <div className="space-y-5">
    <header className="border-b border-border-divider pb-4">
      <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">03 · Comparison</p>
      <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Compared to the usual</h2>
      <p className="mt-1 text-sm text-text-secondary">Compare this hack with the usual order at the same location.</p>
    </header>
    <Field label="Usual order name" htmlFor={id + '-name'}><Input id={id + '-name'} maxLength={120} value={draft.usualName} placeholder="e.g., Regular chicken burrito" onChange={e => onOrder({ usualName: e.target.value })} /></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Usual order calories (kcal)" htmlFor={id + '-kcal'}><Input id={id + '-kcal'} type="number" min="0" max="10000" step="any" value={draft.usualCalories} onChange={e => onOrder({ usualCalories: e.target.value })} /></Field>
      <Field label="Usual order protein (g)" htmlFor={id + '-protein'}><Input id={id + '-protein'} type="number" min="0" max="1000" step="any" value={draft.usualProtein} onChange={e => onOrder({ usualProtein: e.target.value })} /></Field>
    </div>
    {fullComparison && <div className="overflow-auto rounded-xl border border-border-default"><table className="w-full text-left text-sm"><caption className="px-3 py-2 text-left font-semibold">Measured nutrition per serving</caption><thead><tr>{["Nutrient","This order","Usual order"].map(col=><th key={col} scope="col" className="border-t p-2">{col}</th>)}</tr></thead><tbody>{([
        ["Calories", "kcal", macroReady ? totals.calories : undefined, existing?.calories], ["Protein","g",macroReady ? totals.protein_g : undefined,existing?.protein_g],
        ["Carbs","g",macroReady ? totals.carbs_g : undefined,undefined], ["Fat","g",macroReady ? totals.fat_g : undefined,undefined],
        ["Sodium","mg",undefined,undefined], ["Sugar","g",undefined,undefined], ["Fiber","g",macroReady ? totals.fiber_g : undefined,undefined],
      ] as const).map(([label,unit,current,usual])=><tr key={label} className="border-t"><th scope="row" className="p-2 font-medium">{label}</th><td className="p-2 tabular-nums">{current == null ? "Not available" : current+unit}</td><td className="p-2 tabular-nums">{usual == null ? "Not available" : usual+unit}</td></tr>)}</tbody></table>
      <p className="border-t p-2 text-xs text-text-secondary">Only verified values are compared. The current service supports usual-order calories and protein; unavailable values are not zero.</p></div>}
    <p className="text-xs text-text-secondary">Use the restaurant’s published nutrition for the same serving. If you can’t verify these values, leave the comparison blank.</p>
    <div className="rounded-xl border border-border-default bg-background-warm p-4">
      <h3 className="text-sm font-bold text-brand-navy">This order</h3>
      {!macroReady ? <p className="mt-1 text-sm text-text-secondary">Add ingredients and calculate macros on the next step to see this order’s calories and protein.</p> : <>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold">This order</dt><dd>{totals.calories} kcal · {totals.protein_g} g protein</dd></div>
          {existing && <div><dt className="font-semibold">The usual · {existing.name}</dt><dd>{existing.calories} kcal · {existing.protein_g} g protein</dd></div>}
        </dl>
        {existing && <p className="mt-3 border-t border-border-divider pt-3 text-sm text-text-secondary">
          {difference(totals.calories, existing.calories, 'kcal', 'Same calories')}; {difference(totals.protein_g, existing.protein_g, 'g', 'same protein', ' protein')} vs. the usual.
        </p>}
      </>}

    </div>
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
