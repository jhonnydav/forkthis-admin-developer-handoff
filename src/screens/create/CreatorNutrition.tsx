import { useEffect, useState } from 'react'
import { Button, Field, Input, LiveMessage, Panel, Segmented, SideSheet, Textarea } from '@/components/ui'
import { IngredientPills } from './IngredientPills'
import foods from '@/data/ingredientStarter.json'
import { NutritionFields } from '@/screens/editor/NutritionFields'
import { estimateNutrition, type EstimateResult } from '@/lib/nutritionEstimate'
import type { ContentItem } from '@/models/content'
import { focusField, type FieldState } from '@/screens/editor/sections'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>
type Payload = { calories: number; protein: number; carbs: number; fat: number; sodium?: number; sugar?: number; nutritionEstimate?: { ingredients: string[]; servings: number }; nutritionInputs?: { ingredients: string; servings: string } }

export function CreatorNutrition({ item, onChange, onEditIngredients, fs, manualField, onManualClose, disabled }: {
  item: Dish; onChange: (patch: Partial<Payload>) => void; onEditIngredients: () => void; fs: FieldState
  manualField: string | null; onManualClose: () => void; disabled: boolean
}) {
  const [manual, setManual] = useState(false)
  const manualOpen = manual || !!manualField
  useEffect(() => { if (manualField && !disabled) focusField(manualField) }, [manualField, disabled])
  const servings = item.payload.nutritionInputs?.servings ?? String(item.payload.nutritionEstimate?.servings ?? 1)
  const hackLines = item.payload.nutritionInputs?.ingredients ?? item.payload.nutritionEstimate?.ingredients.join('\n') ?? ''
  const setInputs = (patch: Partial<{ ingredients: string; servings: string }>) => onChange({ nutritionInputs: { ingredients: hackLines, servings, ...patch } })
  const [estimate, setEstimate] = useState<{ result: EstimateResult; fingerprint: string } | null>(null)
  const lines = item.kind === 'recipe' ? item.payload.ingredients.filter(line => line.trim()) : hackLines.split(/\r?\n/).filter(line => line.trim())
  const servingCount = Number(servings)
  const validServings = Number.isInteger(servingCount) && servingCount >= 1 && servingCount <= 100
  const fingerprint = JSON.stringify([lines, servings])
  const current = estimate?.fingerprint === fingerprint ? estimate.result : null
  const savedEstimate = item.payload.nutritionEstimate
  const stale = savedEstimate && (JSON.stringify(savedEstimate.ingredients) !== JSON.stringify(lines) || savedEstimate.servings !== servingCount)
  const [info, setInfo] = useState(false)
  const [foodSheet, setFoodSheet] = useState(false)
  const readiness = estimateNutrition(lines, 1)
  const measured = readiness.matches.length + readiness.unresolved.length
  const [basis, setBasis] = useState<'serving' | 'whole'>('serving')
  const whole = item.kind === 'recipe' && basis === 'whole'
  const scale = (value: number, count: number) => whole ? Math.round(value * count) : value
  const stats = (values: { calories: number; protein: number; carbs: number; fat: number }, count = servingCount) => <div className="creator-stats" role="group" aria-label={whole ? 'Whole recipe' : 'Per serving'}>
    {([['calories', 'kcal'], ['protein', 'g protein'], ['carbs', 'g carbs'], ['fat', 'g fat']] as const).map(([key, unit]) => <div key={key} className="creator-stat"><strong>{scale(values[key], count)}</strong><span>{unit}</span></div>)}
  </div>
  const changed = item.kind === 'hack' && !lines.length && (item.payload.orderMods ?? []).some(mod => mod.kind !== 'side' && mod.item.trim())
  const hasSaved = item.payload.calories > 0 || item.payload.protein > 0
  return <Panel as="section" padding="md" aria-labelledby="nutrition-title" className="creator-card">
    <div className="flex items-start justify-between gap-3">
      <div><h2 id="nutrition-title" className="creator-card-title">{whole ? 'Nutrition for the whole recipe' : 'Nutrition per serving'}</h2><p className="creator-card-hint">Calculate from the ingredients, or enter values you already have.</p></div>
      <Button type="button" variant="ghost" size="sm" aria-label="About these values" aria-haspopup="dialog" title="About these values" onClick={() => setInfo(true)}>About</Button>
    </div>
    <SideSheet open={info} onClose={() => setInfo(false)} title="About these values" titleId="creator-nutrition-about" size="sm"><div className="grid gap-3 text-sm text-text-secondary">
      <p>Based on ForkThis’s small starter food list, not a verified nutrition database. Values are approximate; check food, preparation, portion size and any omitted ingredients.</p>
      <p>Foods it knows: {foods.map(food => food.name).join(' · ')}</p>
    </div></SideSheet>
    <fieldset disabled={disabled} className="mt-4 grid min-w-0 gap-4 border-0 p-0">
      {changed && <p className="rounded-xl bg-background-warm p-3 text-sm text-text-secondary" role="note">Nutrition for the changed order is not available. Any figures here are for the order before your changes, unless you add ingredient amounts below.</p>}
      <div className="creator-nutri-readiness">
        <div><strong>{measured ? `${readiness.matches.length} of ${measured} measured ingredients matched` : 'Add measured ingredients'}</strong>
          <p>{!measured ? 'Add an amount for at least one ingredient to calculate an estimate.' : readiness.unresolved.length ? `${readiness.unresolved.length} need a food match or amount before a complete estimate.` : 'Review the matches below the estimate before saving values.'}</p></div>
        {(item.kind === 'hack' || !measured || readiness.unresolved.length > 0) && <Button type="button" variant="secondary" size="sm" onClick={item.kind === 'hack' ? () => setFoodSheet(true) : onEditIngredients}>{lines.length ? 'Edit ingredients' : 'Add ingredients'}</Button>}
      </div>
      <div className="creator-nutri-bar">
        <Field label="Number of servings"><Input type="number" min={1} max={100} step={1} value={servings} onChange={event => setInputs({ servings: event.target.value })} /></Field>
        <div className="creator-quick-amounts" role="group" aria-label="Suggested serving counts">{[1, 2, 4].map(count => <Button key={count} type="button" variant="secondary" size="sm" aria-pressed={servingCount === count} onClick={() => setInputs({ servings: String(count) })}>{count}</Button>)}</div>
        <Button type="button" onClick={() => setEstimate({ result: estimateNutrition(lines, servingCount), fingerprint })} disabled={!validServings || !measured}>Get nutrition values</Button>
      </div>
      {item.kind === 'recipe' && (current || hasSaved) && <div><Segmented label="Show nutrition for" size="sm" value={basis} onChange={setBasis} options={[{ value: 'serving', label: 'Per serving' }, { value: 'whole', label: 'Whole recipe' }]} /></div>}
      {!validServings && <LiveMessage role="alert" className="text-sm text-error-red">Enter a whole number from 1 to 100.</LiveMessage>}
      {current && <LiveMessage as="div" className="grid gap-3">
        {current.unresolved.length > 0
          ? <div className="grid gap-2 rounded-xl bg-background-warm p-4 text-sm text-text-secondary">
              <p><strong className="text-text-primary">Nutrition incomplete · {current.unresolved.length} {current.unresolved.length === 1 ? 'ingredient needs' : 'ingredients need'} review.</strong> Needs an amount and a food from the list: <strong className="text-text-primary">{current.unresolved.join('; ')}</strong>. No incomplete totals were applied.</p>
            </div>
          : <>{stats(current.values)}<div><Button type="button" onClick={() => onChange({ ...current.values, nutritionEstimate: { ingredients: [...lines], servings: servingCount } })}>Use these values</Button></div></>}
        {current.matches.length > 0 && <details className="text-xs text-text-secondary"><summary className="cursor-pointer font-semibold text-primary">How this was worked out</summary><ul className="mt-2 grid gap-1">{current.matches.map((match, index) => <li key={index}>{match.line} → {match.food} ({Math.round(match.grams)} g)</li>)}</ul></details>}
      </LiveMessage>}
      {!current && hasSaved && <div className="grid gap-2"><p className="text-xs font-semibold text-text-secondary">Saved values</p>{stats(item.payload, savedEstimate?.servings ?? servingCount)}{savedEstimate && stale && <p className="text-xs text-text-secondary">Ingredients or servings changed since this estimate. Recalculate, or edit the values below.</p>}</div>}
      <div><Button variant="ghost" type="button" size="sm" aria-haspopup="dialog" onClick={() => setManual(true)}>Enter or edit values yourself</Button></div>
    </fieldset>
    <SideSheet open={foodSheet} onClose={() => setFoodSheet(false)} title="Ingredients in your final order" titleId="creator-nutrition-ingredients"
      footer={<Button onClick={() => setFoodSheet(false)}>Done</Button>}>
      <IngredientPills dishName={item.payload.title} lines={lines} onChange={next => setInputs({ ingredients: next.join('\n') })} />
      <details className="mt-4 text-sm"><summary className="cursor-pointer">Paste ingredient amounts</summary>
        <Field label="Ingredient amounts" hint="One ingredient per line, e.g. 200 g chicken breast."><Textarea rows={4} value={hackLines} onChange={event => setInputs({ ingredients: event.target.value })} /></Field>
      </details>
    </SideSheet>
    <SideSheet open={manualOpen} onClose={() => { setManual(false); onManualClose() }} title="Enter nutrition values" titleId="creator-nutrition-manual"
      footer={<Button onClick={() => { setManual(false); onManualClose() }}>Done</Button>}>
      <fieldset disabled={disabled} className="grid min-w-0 gap-4 border-0 p-0">
        <NutritionFields values={item.payload} fs={fs} onChange={patch => onChange({ ...patch, nutritionEstimate: undefined })} />
      </fieldset>
    </SideSheet>
  </Panel>
}
