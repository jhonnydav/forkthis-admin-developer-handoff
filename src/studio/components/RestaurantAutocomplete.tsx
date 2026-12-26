import { Plus } from '@/theme/AdminGlyphs'
import { Input } from "@/components/ui/Field";
import { useEffect, useId, useRef, useState } from 'react'

type Props = { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void; inputId?: string; autoFocus?: boolean; placeholder?: string; ariaLabel?: string; onAddRestaurant?: (query:string)=>void; addLabel?: string }
export function RestaurantAutocomplete({ options, value, onChange, inputId, autoFocus, placeholder = "Search restaurants", ariaLabel = "Restaurant preset", onAddRestaurant, addLabel = "Add New Restaurant" }: Props) {
  const id = useId()
  const ref = useRef<HTMLInputElement>(null)
  const suppressRestoredFocus=useRef(false)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const current = options.find(o => o.id === value)?.label || value
  useEffect(()=>{setOpen(false);setQuery('')},[value])
  const filtered = options.filter(o => o.label.toLowerCase().replace(/[^a-z0-9]/g, '').includes(query.toLowerCase().replace(/[^a-z0-9]/g, '')))
  const addId = '__create_restaurant__'
  const matches = onAddRestaurant ? [{id:addId,label:addLabel},...filtered] : filtered
  const select = (item: Props['options'][number]) => { setOpen(false); if (item.id === addId) {suppressRestoredFocus.current=true;onAddRestaurant?.(query.trim());setQuery('');return} onChange(item.id);setQuery('');ref.current?.focus() }
  return <div className="relative">
    <Input id={inputId} ref={ref} autoFocus={autoFocus} role="combobox" aria-label={ariaLabel} aria-autocomplete="list"
      aria-expanded={open} aria-controls={id} aria-activedescendant={open && matches[active] ? `${id}-${active}` : undefined}
      className="w-full h-11 px-3 rounded-xl border border-border-strong bg-white text-sm text-text-primary"
      placeholder={placeholder} value={open ? query : current}
      onClick={() => { suppressRestoredFocus.current=false; if (!open) { setQuery(''); setActive(0); setOpen(true) } }}
      onFocus={() => {if(suppressRestoredFocus.current){suppressRestoredFocus.current=false;return} if (!open) { setQuery(''); setActive(0); setOpen(true) } }}
      onBlur={() => setOpen(false)}
      onChange={e => { setOpen(true); setActive(0); setQuery(e.target.value) }}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false) }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          if (!open) { setOpen(true); setActive(0); return }
          const next = Math.max(0, Math.min(matches.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)))
          setActive(next); document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
        }
        if (e.key === 'Enter' && open && matches[active]) { e.preventDefault(); select(matches[active]) }
      }}
    />
    <ul id={id} role="listbox" aria-label="Matching restaurants" hidden={!open}
      className="ui-autocomplete-popup absolute z-30 inset-x-0 top-full mt-2 max-h-48 overflow-y-auto border border-border-default bg-white shadow-lg">
      {matches.map((item, index) => <li id={`${id}-${index}`} key={item.id} role="option" aria-selected={index === active}
        onMouseDown={e => e.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => select(item)}
        className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${index === active ? 'bg-primary-soft' : ''} ${item.id===addId?'border-b border-border-divider font-semibold text-primary':'text-brand-navy'}`}>{item.id===addId&&<Plus size={16} aria-hidden/>}{item.label}</li>)}
      {!filtered.length && <li role="presentation" className="px-2.5 py-2 text-xs text-slate-600">{onAddRestaurant ? "No matching restaurants. Add a new one above." : "No matching restaurants. Try a shorter search."}</li>}
    </ul>
  </div>
}
