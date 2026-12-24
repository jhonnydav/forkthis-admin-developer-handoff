import { Info, MagnifyingGlass, Plus, Sparkle, Trash } from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState } from 'react'
import { STUDIO_DEMO, studioFetch } from '../demoApi'
import { API_BASE, type CardIngredient, type UsdaFoodItem } from '../types'

type Props = {
  showMeasures?: boolean
  requireExplicitGrams?: boolean
  ingredients: CardIngredient[]
  onIngredientsChange: (next: CardIngredient[]) => void
  onDirtyChange?: (dirty: boolean) => void
}

type DraftRow = { quantity?: string; measure?: string; id: string; label: string; grams: string; base: UsdaFoodItem; source: CardIngredient['source'] }
type Macros = Pick<CardIngredient, 'calories' | 'protein_g' | 'carbs_g' | 'fat_g' | 'fiber_g'>
const KEYS = ['calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'] as const
const ZERO: Macros = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }

const decimal = (value: number, precise = 1) => Math.round(value * 10 ** precise) / 10 ** precise

export function scaleToGrams(food: UsdaFoodItem, grams: number): Macros {
  return Object.fromEntries(KEYS.map(key => [key, decimal(food[key] * (grams / 100), key === 'calories' ? 0 : 1)])) as Macros
}

function sumMacros(items: CardIngredient[]): Macros {
  return Object.fromEntries(KEYS.map(key => [key, decimal(items.reduce((sum, item) => sum + item[key], 0), key === 'calories' ? 0 : 1)])) as Macros
}

function currentRow(item: CardIngredient): DraftRow {
  const base = item.base_per_100g ?? {
    name: item.name,
    ...Object.fromEntries(KEYS.map(key => [key, item.grams > 0 ? item[key] / item.grams * 100 : ZERO[key]])) as Macros,
  }
  const portion = /^(\d+(?:\.\d+)?)\s+(cups?|scoops?|pieces?|servings?)$/i.exec(item.unit_label)
  return { quantity: portion?.[1] ?? String(item.grams), measure: portion?.[2].replace(/s$/, '') ?? 'g', id: item.id, label: item.name, grams: String(item.grams), source: item.source, base }
}

function lookupResult(value: unknown): value is UsdaFoodItem {
  if (!value || typeof value !== 'object' || typeof (value as UsdaFoodItem).name !== 'string') return false
  return KEYS.every(key => typeof (value as UsdaFoodItem)[key] === 'number' && Number.isFinite((value as UsdaFoodItem)[key]) && (value as UsdaFoodItem)[key] >= 0)
}

function validGrams(grams: string) {
  return grams.trim() !== '' && Number.isFinite(Number(grams)) && Number(grams) > 0
}

function canScale(row: DraftRow) {
  return validGrams(row.grams) && KEYS.every(key => Number.isFinite(row.base[key] * (Number(row.grams) / 100) * 10))
}

function MacroValues({ macros, total = false }: { macros: Macros; total?: boolean }) {
  const fields = [
    ['Calories', macros.calories, ' kcal'],
    ['Protein', macros.protein_g, ' g'],
    ['Carbs', macros.carbs_g, ' g'],
    ['Fat', macros.fat_g, ' g'],
    ['Fiber', macros.fiber_g, ' g'],
  ] as const
  return (
    <dl className={total ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5' : 'flex flex-wrap gap-x-5 gap-y-1'}>
      {fields.map(([label, value, unit]) => (
        <div key={label} className={total ? 'rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200' : 'flex items-baseline gap-1.5'}>
          <dt className="text-xs text-slate-600">{label}</dt>
          <dd className={total ? 'text-base font-bold text-brand-navy tabular-nums' : 'text-xs font-semibold text-brand-navy tabular-nums'}>{value}{unit}</dd>
        </div>
      ))}
    </dl>
  )
}

function NutritionSource() {
  const id = useId()
  const anchor = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const show = !dismissed && (hovered || focused || pinned)

  useEffect(() => {
    if (!show) return
    const dismiss = () => { setPinned(false); setDismissed(true) }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss() }
    const onOutside = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) dismiss()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onOutside)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onOutside)
    }
  }, [show])

  return (
    <div
      ref={anchor}
      className="relative ml-auto shrink-0"
      onPointerEnter={event => {
        if (event.pointerType !== 'mouse') return
        setHovered(true)
        setDismissed(false)
      }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false) }}
    >
      <button
        type="button"
        aria-label="Nutrition source"
        aria-describedby={show ? id : undefined}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        onFocus={() => { setFocused(true); setDismissed(false) }}
        onBlur={() => { setFocused(false); setPinned(false) }}
        onClick={() => {
          if (pinned && !dismissed) { setPinned(false); setDismissed(true) }
          else { setPinned(true); setDismissed(false) }
        }}
      >
        <Info className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      {show && (
        <div className="absolute right-0 top-full z-20 w-60 pt-1">
          <p role="tooltip" id={id} className="rounded-lg bg-primary px-3 py-2 text-xs leading-relaxed text-white shadow-md">
            {STUDIO_DEMO
              ? 'Bundled demo values, not a live lookup. Per-100 g values are scaled to your amount.'
              : 'USDA FoodData Central values per 100 g are scaled to your amount. Curated values may be used offline.'}
          </p>
        </div>
      )}
    </div>
  )
}

export function IngredientStep({ ingredients, onIngredientsChange, onDirtyChange, requireExplicitGrams = false, showMeasures = false }: Props) {
  const [rows, setRows] = useState<DraftRow[]>(() => ingredients.map(currentRow))
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UsdaFoodItem[]>([])
  const [resultQuery, setResultQuery] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = useId()
  const confirmedById = new Map(ingredients.map(item => [item.id, item]))
  function labelFor(row: DraftRow) {
    return showMeasures && row.measure && row.measure !== "g" ? row.quantity + " " + row.measure + (Number(row.quantity) === 1 ? "" : "s") : row.grams + " g"
  }
  const dirty = rows.length !== ingredients.length || rows.some((row, idx) => row.id !== ingredients[idx]?.id || Number(row.grams) !== ingredients[idx]?.grams || (showMeasures && (row.measure !== currentRow(ingredients[idx]).measure || (row.measure !== "g" && row.quantity !== currentRow(ingredients[idx]).quantity))))
  const canGenerate = dirty && rows.every(row => canScale(row) && (!showMeasures || row.measure === "g" || validGrams(row.quantity ?? "")))
  const scope = query.trim()
  const visible = open && scope.length >= 2
  const activeId = active >= 0 && resultQuery === scope && results[active] ? `${id}-result-${active}` : undefined
  const input = useRef<HTMLInputElement>(null)
  const addSequence = useRef(0)

  useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])
  useEffect(() => {
    if (scope.length < 2 || !open) return
    const controller = new AbortController()
    let stale = false
    const timer = window.setTimeout(async () => {
      setStatus('loading')
      setResultQuery(scope)
      setResults([])
      setActive(-1)
      try {
        const response = await studioFetch(`${API_BASE}/api/usda/search?q=${encodeURIComponent(scope)}&limit=6`, { signal: controller.signal })
        if (!response.ok) throw new Error('Unable to search')
        const payload = await response.json()
        if (!Array.isArray(payload.foods)) throw new Error('Invalid search response')
        if (stale) return
        const matches = payload.foods.filter(lookupResult) as UsdaFoodItem[]
        const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
        const terms = normalized(scope).split(/\s+/).filter(Boolean)
        setResults(payload.source === 'offline_usda'
          ? matches.filter(food => terms.length > 0 && terms.every(term => normalized(food.name).includes(term)))
          : matches)
        setStatus('ready')
      } catch {
        if (!stale) setStatus('error')
      }
    }, 240)
    return () => {
      stale = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [scope, open])

  const add = (food: UsdaFoodItem) => {
    const id = `ing-${Date.now()}-${addSequence.current++}`
    setRows(current => [...current, { id, label: food.name, measure: "g", quantity: "", grams: requireExplicitGrams && !STUDIO_DEMO ? '' : '100', base: food, source: STUDIO_DEMO ? 'manual' : 'usda' }])
    setQuery('')
    setResults([])
    setResultQuery('')
    setStatus('idle')
    setOpen(false)
    setActive(-1)
    input.current?.focus()
  }

  function generate() {
    if (!canGenerate) return
    onIngredientsChange(rows.map(row => {
      const grams = Number(row.grams)
      return { id: row.id, name: row.label, grams, unit_label: labelFor(row), source: row.source, base_per_100g: row.base, ...scaleToGrams(row.base, grams) }
    }))
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-brand-navy">Ingredients &amp; macros</h2>
        <p className="mt-1 text-sm text-slate-600">{showMeasures ? "Choose an ingredient, its quantity and measurement. For a household measure, enter the actual total weight to calculate nutrition." : "Choose ingredients and enter grams."}</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
        <div className="-mt-1 flex items-center gap-2">
          <label htmlFor={`${id}-input`} className="text-sm font-semibold text-brand-navy">Search ingredients</label>
          <NutritionSource />
        </div>
        <div className="relative mt-2">
          <MagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
          <input
            ref={input}
            id={`${id}-input`}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={visible}
            aria-controls={`${id}-results`}
            aria-activedescendant={activeId}
            autoComplete="off"
            value={query}
            placeholder="Try chicken, rice or mushrooms"
            className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
            onFocus={() => setOpen(true)}
            onBlur={() => { setOpen(false); setActive(-1) }}
            onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1) }}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Escape' && open && scope.length >= 2) {
                event.preventDefault()
                event.stopPropagation()
                setOpen(false)
                setActive(-1)
              } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && visible && results.length && resultQuery === scope) {
                event.preventDefault()
                setActive(prev => event.key === 'ArrowDown' ? (prev + 1) % results.length : (prev < 0 ? results.length - 1 : (prev - 1 + results.length) % results.length))
              } else if (event.key === 'Enter' && visible && active >= 0 && resultQuery === scope && results[active]) {
                event.preventDefault()
                add(results[active])
              }
            }}
          />
          <div hidden={!visible} className="mt-1 rounded-xl border border-slate-200 bg-white p-1">
            <ul id={`${id}-results`} role="listbox" aria-label="Ingredient matches" className="max-h-52 overflow-y-auto">
              {resultQuery === scope && status === 'ready' && results.map((food, index) => (
                <li
                  key={food.fdcId ?? `${food.name}-${index}`}
                  id={`${id}-result-${index}`}
                  role="option"
                  aria-selected={active === index}
                  onPointerDown={event => event.preventDefault()}
                  onClick={() => add(food)}
                  className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-brand-navy hover:bg-slate-100 ${active === index ? 'bg-slate-100' : ''}`}
                >
                  <span className="min-w-0 break-words">{food.name}</span><Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
                </li>
              ))}
            </ul>
            <p role="status" className={`px-3 py-2 text-xs text-slate-600 ${resultQuery === scope && status === 'ready' && results.length ? 'sr-only' : ''}`}>
              {resultQuery !== scope || status === 'idle' || status === 'loading' ? 'Searching…' : status === 'error' ? 'Search unavailable. Try re-entering your ingredient.' : results.length ? `${results.length} ingredient matches` : `No ${STUDIO_DEMO ? 'sample ' : ''}matches. Try a simpler food name.`}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2" aria-label="Added ingredients">
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-600">No ingredients added yet.</p>
        ) : rows.map(row => {
          const confirmed = confirmedById.get(row.id)
          const showMacros = confirmed && Number(row.grams) === confirmed.grams
          return (
            <div key={row.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 flex-1 basis-32 break-words text-sm font-semibold text-brand-navy">{row.label}</p>
                {showMeasures ? <div className="flex flex-wrap items-end gap-2">
                  <label className="grid gap-1 text-xs text-text-secondary">Quantity<input type="number" step="any" min="0" aria-label={`Quantity for ${row.label}`} value={row.measure === "g" ? row.grams : row.quantity ?? ""} onChange={e => {const v=e.target.value; setRows(prev => prev.map(x => x.id !== row.id ? x : x.measure === "g" ? {...x, grams:v, quantity:v} : {...x, quantity:v, grams:""}))}} className="h-10 w-20 rounded-lg border px-2" /></label>
                  <label className="grid gap-1 text-xs text-text-secondary">Measurement<select aria-label={`Measurement for ${row.label}`} value={row.measure ?? "g"} onChange={e => {const v=e.target.value; setRows(prev => prev.map(x => x.id !== row.id ? x : {...x, measure:v, quantity:"", grams:""}))}} className="h-10 rounded-lg border px-2">{["g","cup","scoop","piece","serving"].map(u => <option key={u} value={u}>{u === "g" ? "Grams" : u[0].toUpperCase()+u.slice(1)+"s"}</option>)}</select></label>
                  {row.measure && row.measure !== "g" && <label className="grid gap-1 text-xs text-text-secondary">Total weight (g)<input aria-label={`Verified total grams for ${row.label}`} type="number" min="0" step="any" value={row.grams} onChange={e => {const v=e.target.value; setRows(prev => prev.map(x => x.id !== row.id ? x : {...x, grams:v}))}} className="h-10 w-24 rounded-lg border px-2" /></label>}
                </div> : <label className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="sr-only">Grams for {row.label}</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    aria-invalid={!canScale(row)}
                    value={row.grams}
                    onChange={event => { const grams = event.target.value; setRows(prev => prev.map(item => item.id === row.id ? { ...item, grams } : item)) }}
                    className="h-9 w-[5.5rem] rounded-lg border border-slate-300 px-2 text-sm text-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary aria-invalid:border-red-600"
                  />
                  <span aria-hidden="true">g</span>
                </label>}
                <button type="button" aria-label={`Remove ${row.label}`} title="Remove ingredient" onClick={() => setRows(prev => prev.filter(item => item.id !== row.id))} className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <Trash className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {!canScale(row) && <p className="text-xs text-red-700">Enter a valid amount greater than 0 g.</p>}
              {showMacros && <MacroValues macros={confirmed} />}
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!canGenerate} onClick={generate} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-[#173b67] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-700">
          <Sparkle className="h-4 w-4" aria-hidden="true" /> {rows.length === 0 && dirty ? 'Clear macros' : 'Generate macros'}
        </button>
        <p className="text-xs text-slate-600" aria-live="polite">{dirty ? 'Calculate to update totals.' : ingredients.length ? 'Macros are up to date.' : ''}</p>
      </div>

      {ingredients.length > 0 && !dirty && (
        <section className="rounded-2xl bg-slate-50 p-4" aria-label="Total nutrition">
          <h3 className="mb-2 text-sm font-semibold text-brand-navy">Total nutrition</h3>
          <MacroValues macros={sumMacros(ingredients)} total />
        </section>
      )}
    </div>
  )
}
