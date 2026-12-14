import { useId, useRef, useState } from 'react'
import { Button, Chip, Input, LiveMessage, Select } from '@/components/ui'
import { UNITS, existingRow, formatIngredient, searchFoods, type Flexible, type FoodMatch } from '@/lib/ingredientSearch'
import { estimateNutrition } from '@/lib/nutritionEstimate'

const FLEX = /,\s*(to taste|as needed)\s*$/i
/** "2 tbsp olive oil" typed in the search box: amount, unit, then the food. */
const TYPED = new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(${UNITS.join('|')})\\s+(.+)$`, 'i')

/**
 * One search box, then pills. Typing lists matching foods with their calories;
 * picking one opens a one-line amount row; Enter adds it as an outline pill.
 * The recipe still stores plain one-per-line ingredient text.
 */
export function IngredientPills({ lines, onChange, dishName = '' }: { lines: string[]; onChange: (next: string[]) => void; dishName?: string }) {
  const id = useId()
  const box = useRef<HTMLInputElement>(null)
  const amountBox = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [editing, setEditing] = useState<{ index: number; text: string } | null>(null)
  const [picked, setPicked] = useState<FoodMatch | null>(null)
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState<string>('g')
  const [flexible, setFlexible] = useState<Flexible | null>(null)
  const [removed, setRemoved] = useState<{ index: number; text: string } | null>(null)

  const filled = lines.filter(line => line.trim())
  const specific = dishName.match(/sweet potato(?:es)?|chicken|salmon|tomato(?:es)?|rice|potato(?:es)?|chickpeas?|lentils?|eggs?|oats|beef|olive oil|quinoa/gi) ?? []
  const suggestions = [...new Map([...specific, 'olive oil', 'egg', 'rice', 'tomato', 'chickpeas', 'chicken'].flatMap(key => searchFoods(key, 1)).map(match => [match.id, match])).values()]
    .filter(match => existingRow(filled, match.name) < 0).slice(0, 4)
  const parsed = picked ? null : TYPED.exec(query.trim())
  const term = parsed ? parsed[3] : query.trim()
  const results = picked ? [] : searchFoods(term)
  const typed = term.length >= 2
  const name = picked?.name ?? term
  const canAdd = name.length > 0 && (flexible !== null || Number(amount) > 0)
  const duplicate = picked || (parsed && !results.length) ? existingRow(filled, name) : -1

  const reset = () => { setQuery(''); setPicked(null); setAmount(''); setUnit('g'); setFlexible(null); setActive(0); box.current?.focus() }
  const add = (separately = false) => {
    if (!canAdd || (!separately && existingRow(filled, name) >= 0 && picked)) return
    onChange([...filled, formatIngredient({ amount: flexible ? '' : amount, unit, name, prep: '', flexible })])
    setRemoved(null)
    reset()
  }
  const choose = (match: FoodMatch) => {
    if (parsed) { setAmount(parsed[1]); setUnit(UNITS.find(entry => entry.toLowerCase() === parsed[2].toLowerCase()) ?? unit) }
    setPicked(match); setQuery(match.name); window.setTimeout(() => amountBox.current?.focus(), 0)
  }
  const applyEdit = () => {
    if (!editing?.text.trim()) return
    onChange(filled.map((line, index) => index === editing.index ? editing.text.trim() : line))
    setEditing(null)
    box.current?.focus()
  }
  const remove = (index: number) => { setRemoved({ index, text: filled[index] }); onChange(filled.filter((_, position) => position !== index)) }
  const undo = () => {
    if (!removed) return
    const next = [...filled]
    next.splice(Math.min(removed.index, next.length), 0, removed.text)
    setRemoved(null)
    onChange(next)
  }

  return <div className="grid gap-3">
    <div className="relative">
      <Input
        ref={box}
        aria-label="Search for an ingredient"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={results.length ? id + '-results' : undefined}
        aria-activedescendant={results.length ? id + '-match-' + active : undefined}
        aria-autocomplete="list"
        placeholder="Search an ingredient, e.g. olive oil"
        value={query}
        onChange={event => {
          const next = event.target.value
          const match = TYPED.exec(next.trim())
          if (match) { setAmount(match[1]); setUnit(UNITS.find(entry => entry.toLowerCase() === match[2].toLowerCase()) ?? unit) }
          else if (picked || parsed) { setAmount(''); setUnit('g'); setFlexible(null) }
          setQuery(next); setPicked(null); setActive(0)
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); setActive(value => (value + 1) % results.length) }
          else if (event.key === 'ArrowUp' && results.length) { event.preventDefault(); setActive(value => (value - 1 + results.length) % results.length) }
          else if (event.key === 'Enter') { event.preventDefault(); if (results[active]) choose(results[active]); else if (canAdd) add() }
          else if (event.key === 'Escape') reset()
        }}
      />
      {results.length > 0 && <ul id={id + '-results'} role="listbox" aria-label="Matching foods" className="creator-results">
        {results.map((match, index) => <li key={match.id} role="option" id={id + '-match-' + index} aria-selected={index === active}>
          <Button variant="plain" className="creator-result" data-active={index === active || undefined} onClick={() => choose(match)}>
            <span>{match.name}</span><small>{match.kcal} kcal / 100 g</small>
          </Button>
        </li>)}
      </ul>}
    </div>
    {!query && !picked && suggestions.length > 0 && <div className="creator-ingredient-suggest" role="group" aria-label="Suggested ingredients">
      <span>Quick add</span>
      {suggestions.map(match => <Button key={match.id} variant="plain" size="sm" onClick={() => choose(match)}><span aria-hidden="true">+</span> {match.name.split(',')[0]}</Button>)}
    </div>}
    {!picked && typed && results.length === 0 && <p className="text-sm text-text-secondary" role="note">No match for “{term}”. Try a broader name or add it manually. A manual row won’t count towards nutrition yet.</p>}
    {(picked || (typed && results.length === 0)) && <div className="creator-amount" role="group" aria-label={`Amount of ${name}`}>
      <strong className="creator-amount-name">{name}</strong>
      {flexible === null && <>
        <Input ref={amountBox} type="number" min={0} step="any" aria-label="Amount" placeholder="Amount" value={amount} onChange={event => setAmount(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add() } }} />
        <Select aria-label="Unit" value={unit} onChange={event => setUnit(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add() } }}>{UNITS.map(entry => <option key={entry} value={entry}>{entry}</option>)}</Select>
      </>}
      {flexible === null && unit === 'g' && <div className="creator-quick-amounts" role="group" aria-label="Suggested gram amounts">{['25', '50', '100'].map(value => <Chip key={value} selected={amount === value} onClick={() => setAmount(value)}>{value} g</Chip>)}</div>}
      <Chip selected={flexible === 'to taste'} onClick={() => setFlexible(flexible === 'to taste' ? null : 'to taste')}>To taste</Chip>
      {duplicate < 0
        ? <Button size="sm" disabled={!canAdd} onClick={() => add()}>Add</Button>
        : <>
          <p className="w-full text-sm text-text-secondary" role="note">“{filled[duplicate]}” is already in the list.</p>
          <Button size="sm" variant="secondary" onClick={reset}>Use existing row</Button>
          <Button size="sm" variant="secondary" disabled={!canAdd} onClick={() => add(true)}>Add separately</Button>
        </>}
    </div>}
    {filled.length > 0 && <div className="creator-ingredient-count"><strong>{filled.length} {filled.length === 1 ? 'ingredient' : 'ingredients'} added</strong><small>Tap an ingredient to edit it.</small></div>}
    {filled.length > 0 && <ul className="creator-pills" aria-label="Ingredients">
      {filled.map((line, index) => {
        const counted = FLEX.test(line) || estimateNutrition([line], 1).unresolved.length === 0
        return <li key={index + line} className="creator-pill" data-uncounted={counted ? undefined : true}>
          {editing?.index === index ? <div className="creator-ingredient-edit">
            <Input aria-label="Edit ingredient line" autoFocus value={editing.text} onChange={event => setEditing({ index, text: event.target.value })}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); applyEdit() } else if (event.key === 'Escape') { setEditing(null); box.current?.focus() } }} />
            <Button size="sm" disabled={!editing.text.trim()} onClick={applyEdit}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setEditing(null); box.current?.focus() }}>Cancel</Button>
          </div> : <>
            <Button size="sm" variant="plain" aria-label={`Edit ${line}`} onClick={() => setEditing({ index, text: line })}>{line}</Button>
            {!counted && <small title="Not included in nutrition yet">Needs a match or amount</small>}
            <Button size="sm" variant="plain" aria-label={`Remove ${line}`} onClick={() => remove(index)}>✕</Button>
          </>}
        </li>
      })}
    </ul>}
    {removed && <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
      <LiveMessage as="span" role="status">Removed “{removed.text}”.</LiveMessage>
      <Button size="sm" variant="ghost" onClick={undo}>Undo</Button>
    </div>}
  </div>
}
