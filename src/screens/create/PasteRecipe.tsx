import { useState } from 'react'
import { Button, Field, Select, Textarea } from '@/components/ui'
import { parseRecipe, type ParsedRecipe } from '@/lib/recipeParse'

type Place = 'leave' | 'ingredient' | 'step'

/** The alternate way in: paste, read what was understood, then start the draft. */
export function PasteRecipe({ onUse }: { onUse: (recipe: ParsedRecipe) => void }) {
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedRecipe | null>(null)
  const [places, setPlaces] = useState<Record<number, Place>>({})
  function use() {
    if (!parsed) return
    const pick = (place: Place) => parsed.unclear.filter((_, i) => places[i] === place)
    onUse({ ...parsed, ingredients: [...parsed.ingredients, ...pick('ingredient')], steps: [...parsed.steps, ...pick('step')] })
  }
  return (
    <div className="grid gap-3">
      <Field label="Paste the recipe" htmlFor="paste-recipe" hint="Include the name, ingredients and steps. Nothing is saved until you start the draft.">
        <Textarea id="paste-recipe" rows={8} value={text} onChange={event => { setText(event.target.value); setParsed(null); setPlaces({}) }} />
      </Field>
      <div><Button type="button" variant="secondary" disabled={!text.trim()} onClick={() => setParsed(parseRecipe(text))}>Read the recipe</Button></div>
      {parsed && <div className="grid gap-3 rounded-xl border border-border-default p-3 text-sm" role="group" aria-label="What was understood">
        <p><strong>{parsed.title || 'No name found'}</strong> · {parsed.ingredients.length} ingredient{parsed.ingredients.length === 1 ? '' : 's'} · {parsed.steps.length} step{parsed.steps.length === 1 ? '' : 's'}{parsed.servings && ` · serves ${parsed.servings}`}{parsed.time && ` · ${parsed.time}`}</p>
        {parsed.unclear.length > 0 && <div className="grid gap-2">
          <p className="text-text-secondary">We could not place {parsed.unclear.length === 1 ? 'this line' : 'these lines'}. Choose where each goes.</p>
          {parsed.unclear.map((line, i) => <Field key={i} label={line} htmlFor={'unclear-' + i}>
            <Select id={'unclear-' + i} value={places[i] ?? 'leave'} onChange={event => setPlaces(previous => ({ ...previous, [i]: event.target.value as Place }))}>
              <option value="leave">Leave out</option><option value="ingredient">Ingredient</option><option value="step">Step</option>
            </Select>
          </Field>)}
        </div>}
        <div><Button type="button" variant="secondary" onClick={use}>Start draft from this</Button></div>
      </div>}
    </div>
  )
}
