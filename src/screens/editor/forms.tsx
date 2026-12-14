import { restaurantNames } from '@/lib/restaurantNames'
import { useContentItems } from '@/state/contentStore'
import { useId } from 'react'
import { Chip, Input, Segmented, Select, Textarea } from '@/components/ui'
import { ListField } from '@/components/ListField'
import { mealCategoryLabels, type MealCategory } from '@/data/seed'
import type { ContentItem } from '@/models/content'
import { EditorField, EditorSection } from '@/screens/editor/EditorField'
import { ImageSection } from '@/screens/editor/ImageSection'
import { ComparisonFields, NutritionFields } from '@/screens/editor/NutritionFields'
import { TimeField } from '@/screens/editor/TimeField'
import { NEEDED, isFlagged, sectionsFor, type FieldState, type SectionDef } from '@/screens/editor/sections'

const CATEGORIES = Object.keys(mealCategoryLabels) as MealCategory[]
const DIFFICULTIES = ['Easy', 'Medium', 'Hard']

type SetDraft = (fn: (prev: ContentItem) => ContentItem) => void

/** The per-kind form sections. State lives in the screen; this only lays
 * fields out and writes back through `setDraft`. */
export function EditorForm({
  draft,
  setDraft,
  fs,
  activeSection,
  guided = false,
}: {
  draft: ContentItem
  setDraft: SetDraft
  fs: FieldState
  activeSection: string
  guided?: boolean
}) {
  const defs = Object.fromEntries(sectionsFor(draft.kind).map((d) => [d.slug, d])) as Record<string, SectionDef>

  if (draft.kind === 'restaurant') {
    const p = draft.payload
    const set = (fields: Partial<typeof p>) =>
      setDraft((prev) => (prev.kind === 'restaurant' ? { ...prev, payload: { ...prev.payload, ...fields } } : prev))
    if (activeSection === 'basics') return (
        <EditorSection def={defs.basics}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField fieldKey="name" label="Name" value={p.name} onChange={(v) => set({ name: v })} fs={fs} />
            <TextField fieldKey="cuisine" label="Cuisine" value={p.cuisine} onChange={(v) => set({ cuisine: v })} fs={fs} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField fieldKey="location" label="Location" value={p.location} onChange={(v) => set({ location: v })} fs={fs} />
            <TextField fieldKey="hours" label="Hours" value={p.hours} onChange={(v) => set({ hours: v })} fs={fs} />
          </div>
          <EditorField fieldKey="notes" label="Notes" fs={fs}>
            <Textarea rows={3} value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
          </EditorField>
        </EditorSection>
    )
    return (
        <EditorSection def={defs.image} required={fs.required.has('image')}>
          <ImageSection value={p.image ?? ''} onChange={(v) => set({ image: v })} item={draft} flagged={isFlagged(fs, 'image')} guided={guided} />
        </EditorSection>
    )
  }

  if (draft.kind === 'recipe') {
    const p = draft.payload
    const set = (fields: Partial<typeof p>) =>
      setDraft((prev) => (prev.kind === 'recipe' ? { ...prev, payload: { ...prev.payload, ...fields } } : prev))
    const difficulties = p.difficulty && !DIFFICULTIES.includes(p.difficulty) ? [...DIFFICULTIES, p.difficulty] : DIFFICULTIES
    if (activeSection === 'basics') return (
        <EditorSection def={defs.basics} softCard>
          <TextField fieldKey="title" label="Title" value={p.title} onChange={(v) => set({ title: v })} fs={fs} placeholder="e.g. Red Lentil Soup" />
          <CategoryField value={p.category} onChange={(v) => set({ category: v })} fs={fs} />
          <DescriptionField value={p.description} onChange={(v) => set({ description: v })} fs={fs} />
        </EditorSection>
    )
    if (activeSection === 'image') return (
        <EditorSection def={defs.image} required={fs.required.has('image')} softCard>
          <ImageSection value={p.image} onChange={(v) => set({ image: v })} item={draft} flagged={isFlagged(fs, 'image')} guided={guided} />
        </EditorSection>
    )
    if (activeSection === 'nutrition') return (
        <EditorSection def={defs.nutrition} softCard>
          <NutritionFields values={p} onChange={set} fs={fs} />
        </EditorSection>
    )
    if (activeSection === 'timing') return (
        <EditorSection def={{ ...defs.recipe, title: 'Timing and difficulty', description: 'Help people plan their meal.' }} softCard>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
            <EditorField fieldKey="time" label="Time" fs={fs}>
              <TimeField value={p.time} onChange={(v) => set({ time: v })} invalid={isFlagged(fs, 'time')} />
            </EditorField>
            <EditorField fieldKey="difficulty" label="Difficulty" fs={fs} mode="group">
              {({ describedBy }) => (
                <Segmented
                  label="Difficulty"
                  aria-describedby={describedBy}
                  value={p.difficulty}
                  onChange={(v) => set({ difficulty: v })}
                  options={difficulties.map((d) => ({ value: d, label: d }))}
                />
              )}
            </EditorField>
          </div>
        </EditorSection>
    )
    return (
        <EditorSection def={defs.recipe} softCard>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
            <EditorField fieldKey="time" label="Time" fs={fs}><TimeField value={p.time} onChange={(v) => set({ time: v })} invalid={isFlagged(fs, 'time')} /></EditorField>
            <EditorField fieldKey="difficulty" label="Difficulty" fs={fs} mode="group">{({ describedBy }) => <Segmented label="Difficulty" aria-describedby={describedBy} value={p.difficulty} onChange={(v) => set({ difficulty: v })} options={difficulties.map((d) => ({ value: d, label: d }))} />}</EditorField>
          </div>
          <EditorField fieldKey="ingredients" label="Ingredients" fs={fs} mode="own">
            <ListField
              label="Ingredients"
              itemName="ingredient"
              values={p.ingredients}
              onChange={(v) => set({ ingredients: v })}
              placeholder="e.g. 200 g red lentils"
              error={isFlagged(fs, 'ingredients') ? NEEDED : undefined}
            />
          </EditorField>
          <EditorField fieldKey="steps" label="Steps" fs={fs} mode="own">
            <ListField
              label="Steps"
              itemName="step"
              numbered
              values={p.steps}
              onChange={(v) => set({ steps: v })}
              placeholder="e.g. Rinse the lentils"
              error={isFlagged(fs, 'steps') ? NEEDED : undefined}
            />
          </EditorField>
        </EditorSection>
    )
  }

  // hack
  const p = draft.payload
  const set = (fields: Partial<typeof p>) =>
    setDraft((prev) => (prev.kind === 'hack' ? { ...prev, payload: { ...prev.payload, ...fields } } : prev))
  if (activeSection === 'basics') return (
      <EditorSection def={defs.basics}>
        <TextField fieldKey="title" label="Title" value={p.title} onChange={(v) => set({ title: v })} fs={fs} placeholder="e.g. High-protein burrito bowl" />
        <RestaurantField value={p.restaurant} onChange={(v) => set({ restaurant: v })} fs={fs} />
        <CategoryField value={p.category} onChange={(v) => set({ category: v })} fs={fs} />
        <DescriptionField value={p.description} onChange={(v) => set({ description: v })} fs={fs} />
      </EditorSection>
  )
  if (activeSection === 'image') return (
      <EditorSection def={defs.image} required={fs.required.has('image')}>
        <ImageSection value={p.image} onChange={(v) => set({ image: v })} item={draft} flagged={isFlagged(fs, 'image')} guided={guided} />
      </EditorSection>
  )
  if (activeSection === 'nutrition') return (
      <EditorSection def={defs.nutrition}>
        <NutritionFields values={p} onChange={set} fs={fs} />
      </EditorSection>
  )
  if (activeSection === 'order-notes') return (
    <div className="grid gap-4">
      <EditorField fieldKey="orderScriptExtra" label="Additional instructions" fs={fs} mode="own">
        <ListField label="Additional instructions" itemName="line" numbered values={p.orderScript.slice(1)}
          onChange={notes => set({ orderScript: [p.orderScript[0] ?? '', ...notes] })} placeholder="e.g. Ask for the dressing on the side" />
      </EditorField>
      <EditorField fieldKey="proTip" label="Pro tip" fs={fs}>
        <Textarea rows={2} value={p.proTip} invalid={isFlagged(fs, 'proTip')} onChange={e => set({ proTip: e.target.value })} />
      </EditorField>
    </div>
  )
  if (activeSection === 'order' || activeSection === 'benefits') return (
      <EditorSection def={defs.order}>
        {activeSection === 'order' && <>
        <EditorField fieldKey="orderScript" label="Order script" fs={fs} mode="own">
          <ListField
            label="Order script"
            itemName="line"
            numbered
            values={p.orderScript}
            onChange={(v) => set({ orderScript: v })}
            placeholder="e.g. Burrito bowl, brown rice"
            error={isFlagged(fs, 'orderScript') ? NEEDED : undefined}
          />
        </EditorField>
        <EditorField fieldKey="proTip" label="Pro tip" fs={fs}>
          <Textarea rows={2} value={p.proTip} invalid={isFlagged(fs, 'proTip')} onChange={(e) => set({ proTip: e.target.value })} />
        </EditorField>
        </>}
        {(activeSection === 'benefits' || !guided) && <>
        <EditorField fieldKey="whyItWorks" label="Why it works" fs={fs} mode="own">
          <ListField
            label="Why it works"
            itemName="reason"
            values={p.whyItWorks}
            onChange={(v) => set({ whyItWorks: v })}
            error={isFlagged(fs, 'whyItWorks') ? NEEDED : undefined}
          />
        </EditorField>
        <EditorField fieldKey="goalBenefits" label="Goal benefits" fs={fs} mode="own">
          <ListField label="Goal benefits" itemName="goal benefit" values={p.goalBenefits} onChange={(v) => set({ goalBenefits: v })} />
        </EditorField>
        </>}
      </EditorSection>
  )
  return (
      <EditorSection def={defs.comparison}>
        <ComparisonFields hackCalories={p.calories} hackProtein={p.protein} values={p} onChange={set} />
      </EditorSection>
  )
}

function TextField({
  fieldKey,
  label,
  value,
  onChange,
  fs,
  placeholder,
}: {
  fieldKey: string
  label: string
  value: string
  onChange: (v: string) => void
  fs: FieldState
  placeholder?: string
}) {
  return (
    <EditorField fieldKey={fieldKey} label={label} fs={fs}>
      <Input value={value} placeholder={placeholder} invalid={isFlagged(fs, fieldKey)} onChange={(e) => onChange(e.target.value)} />
    </EditorField>
  )
}

function DescriptionField({ value, onChange, fs }: { value: string; onChange: (v: string) => void; fs: FieldState }) {
  const counterId = useId()
  return (
    <EditorField
      fieldKey="description"
      label="Description"
      fs={fs}
      // Outside Field's hint slot, so the count stays visible beside the error.
      footer={
        <p id={counterId} className="mt-1 text-[11px] tabular-nums text-text-tertiary">
          {value.length} / 160
        </p>
      }
    >
      <Textarea
        rows={3}
        value={value}
        aria-describedby={counterId}
        invalid={isFlagged(fs, 'description')}
        onChange={(e) => onChange(e.target.value)}
      />
    </EditorField>
  )
}

/** Chips rather than a segmented control: five categories do not fit one
 * row at 375px, and chips wrap. */
function CategoryField({ value, onChange, fs }: { value: MealCategory; onChange: (v: MealCategory) => void; fs: FieldState }) {
  return (
    <EditorField fieldKey="category" label="Category" fs={fs} mode="group">
      {({ labelId, describedBy }) => (
        <div role="group" aria-labelledby={labelId} aria-describedby={describedBy} className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={value === c} onClick={() => onChange(c)}>
              {mealCategoryLabels[c]}
            </Chip>
          ))}
        </div>
      )}
    </EditorField>
  )
}

/** A hack that works at more than one place. Stored as written, so it reads correctly wherever the name shows. */
const ANY_RESTAURANT = 'Not tied to one restaurant'

function RestaurantField({ value, onChange, fs }: { value: string; onChange: (v: string) => void; fs: FieldState }) {
  const options = [...restaurantNames(useContentItems()), ANY_RESTAURANT]
  // A controlled <select> whose value matches no <option> silently falls
  // back to displaying the first option — which looked selected while the
  // underlying (invalid) value stayed empty, so a fresh hack's Restaurant
  // field showed "Chipotle" without anyone having chosen it. An explicit
  // placeholder keeps what's on screen honest about what's actually set.
  const hasMatch = options.includes(value)
  return (
    <EditorField fieldKey="restaurant" label="Restaurant" fs={fs}>
      <Select value={value} invalid={isFlagged(fs, 'restaurant')} onChange={(e) => onChange(e.target.value)}>
        {!hasMatch && (
          <option value="" disabled>
            Select…
          </option>
        )}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Select>
    </EditorField>
  )
}
