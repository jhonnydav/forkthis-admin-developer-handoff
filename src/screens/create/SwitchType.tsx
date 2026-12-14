import { useState } from 'react'
import { Button, Dialog } from '@/components/ui'
import type { ContentItem } from '@/models/content'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>

/** Only filled fields are listed, so the warning is about this draft and not the form in general. */
export function lostOnSwitch(item: Dish): string[] {
  const p = item.payload
  const rows: [boolean, string][] = item.kind === 'recipe'
    ? [[item.payload.ingredients.length > 0, 'Ingredients'], [item.payload.steps.length > 0, 'Method steps'], [!!item.payload.time, 'Cooking time']]
    : [[!!item.payload.restaurant, 'Restaurant'], [item.payload.orderScript.length > 0, 'Order instructions'], [!!item.payload.proTip, 'Pro tip'], [item.payload.goalBenefits.length + item.payload.whyItWorks.length > 0, 'Benefits'], [!!item.payload.comparisonName, 'Comparison with the usual order']]
  rows.push([p.calories > 0 || p.protein > 0, 'Nutrition values'])
  return rows.filter(([filled]) => filled).map(([, label]) => label)
}

export function SwitchType({ item, onSwitch }: { item: Dish; onSwitch: () => void }) {
  const [open, setOpen] = useState(false)
  const target = item.kind === 'recipe' ? 'Fast Hack' : 'recipe'
  const lost = lostOnSwitch(item)
  return <>
    <div><Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>Make this a {target} instead</Button></div>
    <Dialog open={open} onDismiss={() => setOpen(false)} aria-labelledby="switch-title" className="w-[min(92vw,26rem)] rounded-2xl border border-border-default bg-surface-card p-5">
      {open && <div className="grid gap-3 text-sm">
        <h2 id="switch-title" className="text-lg font-bold text-brand-navy">Start a {target} from this?</h2>
        <p>The name, description, meal and photo come across. {lost.length ? 'These will not:' : 'Nothing else has been filled in yet.'}</p>
        {lost.length > 0 && <ul className="list-disc pl-5">{lost.map(label => <li key={label}>{label}</li>)}</ul>}
        <p className="text-text-secondary">Your current draft is kept as it is.</p>
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="button" onClick={() => { setOpen(false); onSwitch() }}>Start the {target}</Button></div>
      </div>}
    </Dialog>
  </>
}
