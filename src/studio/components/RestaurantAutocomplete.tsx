import { useId, useRef, useState } from 'react'

type Props = { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void; inputId?: string; autoFocus?: boolean; placeholder?: string; ariaLabel?: string }
export function RestaurantAutocomplete({ options, value, onChange, inputId, autoFocus, placeholder = "Search restaurants", ariaLabel = "Restaurant preset" }: Props) {
  const id = useId()
  const ref = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const current = options.find(o => o.id === value)?.label || value
  const matches = options.filter(o => o.label.toLowerCase().replace(/[^a-z0-9]/g, '').includes(query.toLowerCase().replace(/[^a-z0-9]/g, '')))
  const select = (item: Props['options'][number]) => { onChange(item.id); setOpen(false); setQuery(''); ref.current?.focus() }
  return <div className="relative">
    <input id={inputId} ref={ref} autoFocus={autoFocus} role="combobox" aria-label={ariaLabel} aria-autocomplete="list"
      aria-expanded={open} aria-controls={id} aria-activedescendant={open && matches[active] ? `${id}-${active}` : undefined}
      className="w-full h-11 px-3 rounded-xl border border-border-strong bg-white text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
      placeholder={placeholder} value={open ? query : current}
      onClick={() => { if (!open) { setQuery(''); setActive(0); setOpen(true) } }}
      onFocus={() => { if (!open) { setQuery(''); setActive(0); setOpen(true) } }}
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
      className="absolute z-30 inset-x-0 top-full mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
      {matches.map((item, index) => <li id={`${id}-${index}`} key={item.id} role="option" aria-selected={index === active}
        onMouseDown={e => e.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => select(item)}
        className={`cursor-pointer rounded-lg px-2.5 py-2 text-sm text-brand-navy ${index === active ? 'bg-icon-well' : ''}`}>{item.label}</li>)}
      {!matches.length && <li role="presentation" className="px-2.5 py-2 text-xs text-slate-600">No matching restaurants. Try a shorter search.</li>}
    </ul>
  </div>
}
