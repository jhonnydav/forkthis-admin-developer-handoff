import { waitingSince } from '@/lib/reviewQueue'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { Panel } from '@/components/ui'
import { mealCategoryLabels } from '@/data/seed'
import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import type { MissingField } from '@/lib/contentValidation'
import { assetOf, checksFor, imageProvenanceOf } from '@/lib/imageProvenance'
import { comparisonSummary, formatNutritionValue, macroCheck } from '@/lib/nutritionCheck'
import { AppIcons } from '@/theme/icons'
import { sectionId } from '@/screens/editor/sections'
import { ImageReview } from '@/screens/review/ImageReview'
import type { ReviewSectionDef } from '@/screens/review/sections'

/** Everything being approved, read-only, one panel per section. Text stays
 * selectable so a reviewer can quote it back in a rejection. */
export function ReviewSections({
  item,
  assets,
  missing,
  sections,
}: {
  item: ContentItem
  assets: Asset[]
  missing: MissingField[]
  sections: ReviewSectionDef[]
}) {
  const body: Record<string, ReactNode> = {
    summary: <Summary item={item} />,
    nutrition: <Nutrition item={item} />,
    recipe: <RecipeBody item={item} />,
    order: <OrderBody item={item} />,
    details: <Details item={item} />,
    image: <ImageReview item={item} assets={assets} />,
    checks: <Checks item={item} assets={assets} missing={missing} />,
  }
  return (
    <>
      {sections.map((s) => (
        <Panel
          key={s.slug}
          as="section"
          padding="md"
          id={sectionId(s.slug)}
          aria-labelledby={`${sectionId(s.slug)}-title`}
          className="scroll-mt-[calc(var(--editor-header-h,64px)+1rem)] rounded-none border-0 border-b border-border-divider px-4 py-6 shadow-none last:border-b-0 sm:px-6"
        >
          <h2 id={`${sectionId(s.slug)}-title`} className="text-[17px] font-semibold text-brand-navy">
            {s.title}
          </h2>
          <p className="mb-5 mt-1 text-[13px] text-text-secondary">{s.description}</p>
          {body[s.slug]}
        </Panel>
      ))}
    </>
  )
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString()
const None = ({ children = 'None listed' }: { children?: string }) => (
  <span className="text-text-tertiary">{children}</span>
)

type Fact = { label: string; value: ReactNode }

function Facts({ rows }: { rows: Fact[] }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 text-[13px] sm:grid-cols-[140px_minmax(0,1fr)]">
      {rows.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-[12px] text-text-tertiary sm:pt-px">{label}</dt>
          <dd className="mb-1 text-text-primary sm:mb-0">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function SubHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="mb-1.5 mt-5 text-[13px] font-bold text-text-primary">
      {children}
    </h3>
  )
}

function TextList({ items, ordered, label }: { items: string[]; ordered?: boolean; label: string }) {
  if (items.length === 0) return <p className="text-[13px]"><None /></p>
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag aria-label={label} className={clsx('flex flex-col gap-1 pl-5 text-[13px] leading-relaxed text-text-primary', ordered ? 'list-decimal' : 'list-disc')}>
      {items.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </Tag>
  )
}

function Summary({ item }: { item: ContentItem }) {
  const rows: Fact[] = []
  if (item.kind !== 'restaurant') {
    const p = item.payload
    rows.push({ label: 'Description', value: p.description.trim() ? p.description : <None>No description</None> })
    rows.push({ label: 'Category', value: mealCategoryLabels[p.category] ?? <None>No category</None> })
  }
  if (item.kind === 'hack') {
    rows.push({ label: 'Restaurant', value: item.payload.restaurant || <None>No restaurant</None> })
  }
  rows.push(
    { label: 'Author', value: item.author },
    { label: 'Submitted', value: fmtDate(waitingSince(item)) },
    { label: 'Last updated', value: fmtDate(item.updatedAt) },
  )
  return (
    <>
      <Facts rows={rows} />
      {!!item.studioSnapshot?.dietary_tags.length && <div className="mt-3 flex flex-wrap gap-1">{item.studioSnapshot.dietary_tags.map(tag=><span key={tag} className="rounded-full border border-border-default px-2 py-1 text-xs">{tag}</span>)}</div>}
      {item.rejectionReason && (
        // Neutral on purpose: status colours are for status.
        <p className="mt-4 rounded-lg border border-border-strong px-3 py-2 text-[13px] text-text-primary">
          <span className="font-semibold">Sent back before:</span> {item.rejectionReason}
        </p>
      )}
    </>
  )
}

/** A real 0 (a fat-free drink) is a value and reads as one; "—" is only for
 * a figure that is genuinely not there. */
function Stat({ label, value, unit }: { label: string; value: number | null | undefined; unit: string }) {
  return (
    <div>
      <dt className="text-[11px] text-text-tertiary">{label}</dt>
      <dd className="text-[15px] font-bold tabular-nums text-text-primary">
        {typeof value === 'number' && Number.isFinite(value) ? formatNutritionValue(value, unit) : '—'}
      </dd>
    </div>
  )
}

function Nutrition({ item }: { item: ContentItem }) {
  if (item.kind === 'restaurant') return null
  const p = item.payload
  const unknown = item.parityUnknownNutrition ?? []
  const metric = (key:'calories'|'protein'|'carbs'|'fat') => unknown.includes(key) ? null : p[key]
  const check = !unknown.length && [p.calories,p.protein,p.carbs,p.fat].every(Number.isFinite) ? macroCheck(p.calories, p.protein, p.carbs, p.fat) : {tone:'none',text:''}
  return (
    <>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Calories" value={metric('calories')} unit="kcal" />
        <Stat label="Protein" value={metric('protein')} unit="g" />
        <Stat label="Carbs" value={metric('carbs')} unit="g" />
        <Stat label="Fat" value={metric('fat')} unit="g" />
        <Stat label="Sodium" value={p.sodium} unit="mg" />
        <Stat label="Sugar" value={p.sugar} unit="g" />
        {item.studioSnapshot && <Stat label="Fiber" value={item.studioSnapshot.totals.fiber_g} unit="g" />}
      </dl>
      {check.tone !== 'none' && (
        <p className={clsx('mt-3 text-[12px]', check.tone === 'warn' ? 'font-semibold text-status-review-text' : 'text-text-tertiary')}>
          {check.text}
        </p>
      )}
      {item.kind === 'hack' && <Comparison item={item} />}
    </>
  )
}

function Comparison({ item }: { item: ContentItem & { kind: 'hack' } }) {
  const p = item.payload
  const summary = comparisonSummary(p.calories, p.protein, p.comparisonCalories, p.comparisonProtein)
  if (item.studioSnapshot && !item.studioSnapshot.fast_hack_order?.comparison) return <p className="mt-3 text-xs text-text-secondary">Usual order not recorded. No comparison calculated.</p>
  return (
    <>
      <SubHeading>This hack vs the usual order</SubHeading>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-[12px] font-semibold text-text-secondary">This hack</p>
          <dl className="mt-1.5 grid grid-cols-2 gap-3">
            <Stat label="Calories" value={p.calories} unit="kcal" />
            <Stat label="Protein" value={p.protein} unit="g" />
          </dl>
        </div>
        <div className="border-border-divider sm:border-l sm:pl-4">
          <p className="text-[12px] font-semibold text-text-secondary">{p.comparisonName || 'The usual order'}</p>
          <dl className="mt-1.5 grid grid-cols-2 gap-3">
            <Stat label="Calories" value={p.comparisonCalories} unit="kcal" />
            <Stat label="Protein" value={p.comparisonProtein} unit="g" />
          </dl>
        </div>
      </div>
      <p className="mt-3 text-[13px] font-semibold text-text-primary">
        {summary ? `${summary.calories} · ${summary.protein}` : <None>No usual order to compare against</None>}
      </p>
    </>
  )
}

function RecipeBody({ item }: { item: ContentItem }) {
  if (item.kind !== 'recipe') return null
  const p = item.payload
  return (
    <>
      <Facts
        rows={[
          { label: 'Time', value: p.time || <None>Not set</None> },
        ]}
      />
      <SubHeading>Ingredients ({p.ingredients.length})</SubHeading>
      <TextList items={p.ingredients} label="Ingredients" />
      <SubHeading>Steps ({p.steps.length})</SubHeading>
      <TextList items={p.steps} ordered label="Steps" />
      {!!item.studioSnapshot?.why_it_works?.length && <><SubHeading>Why it works</SubHeading><TextList items={item.studioSnapshot.why_it_works} label="Why it works"/></>}
      {!!item.studioSnapshot?.goal_benefits?.length && <><SubHeading>Goal Benefits</SubHeading><TextList items={item.studioSnapshot.goal_benefits} label="Goal Benefits"/></>}
    </>
  )
}

function OrderBody({ item }: { item: ContentItem }) {
  if (item.kind !== 'hack') return null
  const p = item.payload
  return (
    <>
      <h3 className="mb-1.5 text-[13px] font-bold text-text-primary">Order script</h3>
      <TextList items={p.orderScript} ordered label="Order script" />
      {item.studioSnapshot && <><SubHeading>Order details</SubHeading><Facts rows={[{label:"Order name",value:item.studioSnapshot.fast_hack_order?.order_name || <None/>},{label:"Add",value:item.studioSnapshot.fast_hack_order?.additions.join(", ") || <None/>},{label:"Remove",value:item.studioSnapshot.fast_hack_order?.removals.join(", ") || <None/>}]}/></>}
      <SubHeading>Pro tip</SubHeading>
      <p className="text-[13px] leading-relaxed text-text-primary">{p.proTip || <None>No pro tip</None>}</p>
      <SubHeading>Why it works</SubHeading>
      <TextList items={p.whyItWorks} label="Why it works" />
      <SubHeading>Goal benefits</SubHeading>
      <TextList items={p.goalBenefits} label="Goal benefits" />
    </>
  )
}

function Details({ item }: { item: ContentItem }) {
  if (item.kind !== 'restaurant') return null
  const p = item.payload
  const orNone = (v: string | undefined) => (v?.trim() ? v : <None>Not set</None>)
  return (
    <Facts
      rows={[
        { label: 'Name', value: orNone(p.name) },
        { label: 'Cuisine', value: orNone(p.cuisine) },
        { label: 'Location', value: orNone(p.location) },
        { label: 'Hours', value: orNone(p.hours) },
        { label: 'Notes', value: orNone(p.notes) },
      ]}
    />
  )
}

function Checks({ item, assets, missing }: { item: ContentItem; assets: Asset[]; missing: MissingField[] }) {
  const hasImage = imageProvenanceOf(item, assets) !== 'none'
  return (
    <>
      <div className="mb-5 rounded-lg border border-border-default bg-background-warm p-4">
        <h3 className="mb-2 text-sm font-semibold text-brand-navy">Still needed before publishing</h3>
        {missing.length>0?<><p className="mb-2 text-xs text-status-review-text">Resolve these required checks before publishing.</p><ul aria-label="Still needed before publishing" className="space-y-2">{missing.map(m=><li key={m.key} className="flex items-start gap-2 text-[13px] text-text-primary"><span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-status-review-fill font-semibold text-status-review-text">!</span><span>{m.label}</span></li>)}</ul></>:<p className="flex items-center gap-2 text-[13px] text-text-secondary"><HugeiconsIcon icon={AppIcons.done} size={16} aria-hidden className="text-positive-ink"/>Nothing — this can be published once approved.</p>}
      </div>
      <h3 className="mb-1 text-[13px] font-semibold text-brand-navy">Image checks</h3>
      <p className="mb-3 text-xs text-text-secondary">Manual visual checks. These are review guidance, not confirmed passes.</p>
      {hasImage?<ul className="divide-y divide-border-divider rounded-lg border border-border-default">{checksFor(item,assetOf(item,assets)).map(check=><li key={check.label} className="flex items-start gap-3 p-3"><span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-border-default text-text-secondary">○</span><div className="min-w-0 flex-1"><p className="text-[13px] font-semibold text-brand-navy">{check.label}</p><p className="mt-1 text-xs leading-relaxed text-text-secondary">{check.detail}</p></div><span className="shrink-0 rounded-full bg-background-warm px-2 py-1 text-[10px] font-semibold text-text-secondary">Inspect</span></li>)}</ul>:<p className="text-[13px]"><None>No image to check.</None></p>}
    </>
  )
}
