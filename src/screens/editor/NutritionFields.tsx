import { useState } from 'react'
import clsx from 'clsx'
import { Field, Input } from '@/components/ui'
import { comparisonSummary, macroCheck, sugarCheck } from '@/lib/nutritionCheck'
import { EditorField } from '@/screens/editor/EditorField'
import { isFlagged, type FieldState } from '@/screens/editor/sections'

const DECIMAL = /^\d*\.?\d*$/

/**
 * A number input with its unit inside the field. Stores numbers: empty is
 * 0 (shown as the placeholder), and a value that is not a finite,
 * non-negative number is never written — no NaN.
 *
 * While focused it shows what was typed, not the stored number, so "22."
 * stays on screen on the way to "22.5" instead of snapping back to "22".
 * Blurred, it follows the prop.
 */
export function UnitInput({
  id,
  value,
  onChange,
  unit,
  invalid,
  'aria-describedby': describedBy,
}: {
  id?: string
  value: number
  onChange: (n: number) => void
  unit: string
  invalid?: boolean
  'aria-describedby'?: string
}) {
  const [text, setText] = useState<string | null>(null)
  const fromProp = value === 0 ? '' : String(value)
  return (
    <div className="relative">
      <Input
        id={id}
        aria-describedby={describedBy}
        invalid={invalid}
        inputMode="decimal"
        value={text ?? fromProp}
        placeholder="0"
        onFocus={() => setText(fromProp)}
        onBlur={() => setText(null)}
        onChange={(e) => {
          const raw = e.target.value.trim()
          if (!DECIMAL.test(raw)) return
          setText(raw)
          if (raw === '') return onChange(0)
          if (raw.endsWith('.')) return // not a number yet
          const n = Number(raw)
          if (Number.isFinite(n)) onChange(n)
        }}
        className="pr-11 tabular-nums"
      />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[12px] text-text-tertiary">
        {unit}
      </span>
    </div>
  )
}

/**
 * Like `UnitInput`, but blank means *unknown*, not zero. Sodium and sugar are
 * optional on every item (the consumer app reports them only where a figure
 * exists, and a recipe only when every ingredient has one), so clearing the
 * field must remove the value rather than write a 0 the app would show as
 * "0 mg sodium".
 */
export function OptionalUnitInput({
  id,
  value,
  onChange,
  unit,
}: {
  id?: string
  value: number | undefined
  onChange: (n: number | undefined) => void
  unit: string
}) {
  const [text, setText] = useState<string | null>(null)
  const fromProp = value === undefined ? '' : String(value)
  return (
    <div className="relative">
      <Input
        id={id}
        inputMode="decimal"
        value={text ?? fromProp}
        placeholder="Unknown"
        onFocus={() => setText(fromProp)}
        onBlur={() => setText(null)}
        onChange={(e) => {
          const raw = e.target.value.trim()
          if (!DECIMAL.test(raw)) return
          setText(raw)
          if (raw === '') return onChange(undefined)
          if (raw.endsWith('.')) return // not a number yet
          const n = Number(raw)
          if (Number.isFinite(n)) onChange(n)
        }}
        className="pr-11 tabular-nums"
      />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[12px] text-text-tertiary">
        {unit}
      </span>
    </div>
  )
}

type Macros = { calories: number; protein: number; carbs: number; fat: number }
type Extras = { sodium?: number; sugar?: number }

const MACRO_FIELDS: { key: keyof Macros; label: string; unit: string }[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
]

export function NutritionFields({
  values,
  onChange,
  fs,
}: {
  values: Macros & Extras
  onChange: (fields: Partial<Macros> & Extras) => void
  fs: FieldState
}) {
  const check = macroCheck(values.calories, values.protein, values.carbs, values.fat)
  const sugar = sugarCheck(values.sugar, values.carbs)
  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {MACRO_FIELDS.map((f) => (
          <EditorField key={f.key} fieldKey={f.key} label={f.label} fs={fs} compact>
            <UnitInput
              unit={f.unit}
              value={values[f.key]}
              invalid={isFlagged(fs, f.key)}
              onChange={(n) => onChange({ [f.key]: n })}
            />
          </EditorField>
        ))}
      </div>
      {/* Optional. Placeholder figures until the client supplies a nutrition
          source (web PARITY-V2 #56), so blank is a normal state here. */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <EditorField fieldKey="sodium" label="Sodium (optional)" fs={fs} compact>
          <OptionalUnitInput unit="mg" value={values.sodium} onChange={(n) => onChange({ sodium: n })} />
        </EditorField>
        <EditorField fieldKey="sugar" label="Sugar (optional)" fs={fs} compact>
          <OptionalUnitInput unit="g" value={values.sugar} onChange={(n) => onChange({ sugar: n })} />
        </EditorField>
      </div>
      {sugar && <p className="text-[12px] font-semibold text-status-review-text">{sugar}</p>}
      {check.tone !== 'none' && (
        <p
          className={clsx(
            'text-[12px]',
            check.tone === 'warn' ? 'font-semibold text-status-review-text' : 'text-text-tertiary',
          )}
        >
          {check.text}
        </p>
      )}
    </>
  )
}

type Comparison = { comparisonName: string; comparisonCalories: number; comparisonProtein: number }

export function ComparisonFields({
  hackCalories,
  hackProtein,
  values,
  onChange,
}: {
  hackCalories: number
  hackProtein: number
  values: Comparison
  onChange: (fields: Partial<Comparison>) => void
}) {
  const summary = comparisonSummary(hackCalories, hackProtein, values.comparisonCalories, values.comparisonProtein)
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-[12px] font-semibold text-text-primary">This hack</p>
          <dl className="mt-2 grid grid-cols-2 gap-3">
            <Stat label="Calories" value={hackCalories} unit="kcal" />
            <Stat label="Protein" value={hackProtein} unit="g" />
          </dl>
          <p className="mt-2 text-[11px] text-text-tertiary">From Nutrition above.</p>
        </div>
        <div className="flex flex-col gap-3 border-border-divider sm:border-l sm:pl-5">
          <p className="text-[12px] font-semibold text-text-primary">Usual order</p>
          <Field label="Name">
            <Input
              value={values.comparisonName}
              placeholder="e.g. Chicken burrito"
              onChange={(e) => onChange({ comparisonName: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories">
              <UnitInput unit="kcal" value={values.comparisonCalories} onChange={(n) => onChange({ comparisonCalories: n })} />
            </Field>
            <Field label="Protein">
              <UnitInput unit="g" value={values.comparisonProtein} onChange={(n) => onChange({ comparisonProtein: n })} />
            </Field>
          </div>
        </div>
      </div>
      {summary && (
        <p className="text-[13px] font-semibold text-text-primary">
          {summary.calories} · {summary.protein}
        </p>
      )}
    </>
  )
}

function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div>
      <dt className="text-[11px] text-text-tertiary">{label}</dt>
      <dd className="text-[15px] font-bold tabular-nums text-text-primary">
        {value > 0 ? `${value} ${unit}` : '—'}
      </dd>
    </div>
  )
}
