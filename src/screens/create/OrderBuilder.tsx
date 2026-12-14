import { useState } from 'react'
import { Button, Field, Input, Panel, Segmented, Textarea } from '@/components/ui'
import { MOD_LABEL, modificationError, newModification, orderSentence, type ModKind, type Modification } from '@/lib/orderBuilder'

const KINDS: { value: ModKind; label: string }[] = (Object.keys(MOD_LABEL) as ModKind[]).map(value => ({ value, label: MOD_LABEL[value] }))

/**
 * Build the order from the base menu item and the changes. The ordering line is
 * written from them as they change; if the creator edits the line by hand, it
 * is kept and a button offers to write it again from the changes.
 */
export function OrderBuilder({ line, onLine, initialBase = '', initialMods = [], onOrder }: {
  line: string
  onLine: (text: string) => void
  initialBase?: string
  initialMods?: Modification[]
  onOrder?: (base: string, mods: Modification[]) => void
}) {
  const [base, setBase] = useState(initialBase)
  const [mods, setMods] = useState<Modification[]>(initialMods)
  const [manual, setManual] = useState(() => line.trim().length > 0 && line !== orderSentence(initialBase, initialMods))

  const write = (nextBase: string, nextMods: Modification[]) => {
    setBase(nextBase)
    setMods(nextMods)
    onOrder?.(nextBase, nextMods)
    if (!manual) onLine(orderSentence(nextBase, nextMods))
  }
  const update = (id: string, patch: Partial<Modification>) => write(base, mods.map(mod => mod.id === id ? { ...mod, ...patch } : mod))
  const move = (index: number, by: -1 | 1) => {
    const target = index + by
    if (target < 0 || target >= mods.length) return
    const next = [...mods]
    ;[next[index], next[target]] = [next[target], next[index]]
    write(base, next)
  }
  const generated = orderSentence(base, mods)

  return <Panel as="section" padding="md" aria-labelledby="order-builder-title">
    <h2 id="order-builder-title" className="text-base font-bold text-brand-navy">Build your order</h2>
    <p className="mt-1 text-sm text-text-secondary">Start with the menu item, then add each change once. The ordering line is written for you.</p>
    <div className="mt-4 grid gap-4">
      <Field label="What are you starting with?" hint="The menu item as the restaurant names it, e.g. Crispy chicken sandwich.">
        <Input value={base} onChange={event => write(event.target.value, mods)} placeholder="e.g. Crispy chicken sandwich" />
      </Field>
      <ul className="grid gap-3" aria-label="Changes">
        {mods.map((mod, index) => {
          const problem = modificationError(mod)
          return <li key={mod.id} className="grid gap-2 rounded-xl border border-border-default p-3">
            <Segmented label={`Change ${index + 1}`} value={mod.kind} onChange={kind => update(mod.id, { kind })} options={KINDS} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label={mod.kind === 'swap' ? 'Swap this' : 'Item'} error={problem && !mod.item.trim() ? problem : undefined}>
                <Input value={mod.item} onChange={event => update(mod.id, { item: event.target.value })} placeholder="e.g. pickles" />
              </Field>
              {mod.kind === 'swap' && <Field label="For this" error={problem && mod.item.trim() ? problem : undefined}>
                <Input value={mod.replacement} invalid={!!problem && !!mod.item.trim()} onChange={event => update(mod.id, { replacement: event.target.value })} placeholder="e.g. brown rice" />
              </Field>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" aria-label={`Move change ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
              <Button size="sm" variant="ghost" aria-label={`Move change ${index + 1} down`} disabled={index === mods.length - 1} onClick={() => move(index, 1)}>Move down</Button>
              <Button size="sm" variant="ghost" aria-label={`Remove change ${index + 1}`} onClick={() => write(base, mods.filter(entry => entry.id !== mod.id))}>Remove</Button>
            </div>
          </li>
        })}
      </ul>
      <div><Button variant="secondary" size="sm" onClick={() => write(base, [...mods, newModification()])}>Add a change</Button></div>
      <div id="field-orderScript"><Field label="Ordering line" hint="This is what the customer is told to say. Edit it if you need to.">
        <Textarea rows={2} value={line} onChange={event => { setManual(true); onLine(event.target.value) }} />
      </Field></div>
      {manual && generated && generated !== line && <div><Button variant="secondary" size="sm" onClick={() => { setManual(false); onLine(generated) }}>Refresh from changes</Button></div>}
    </div>
  </Panel>
}
