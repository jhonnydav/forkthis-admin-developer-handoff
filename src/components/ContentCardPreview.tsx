import { AppImage } from '@/components/AppImage'
import { mealCategoryLabels } from '@/data/seed'
import type { ContentItem } from '@/models/content'

/**
 * §7 A-05: "The preview is the reason to build this in the ForkThis
 * tokens at all." Renders the item roughly as the consumer app would —
 * distinct from `ReviewDetail`'s plain dl-summary, which exists to compare
 * facts during a review decision, not to show what a shopper sees.
 */
export function ContentCardPreview({ item, softCard = false, unknownNutrition = false }: { item: ContentItem; softCard?: boolean; unknownNutrition?: boolean }) {
  if (item.kind === 'restaurant') {
    const p = item.payload
    return (
      <div className={softCard
        ? 'overflow-hidden rounded-2xl border-0 bg-surface-card shadow-raised'
        : 'overflow-hidden rounded-2xl bg-surface-card shadow-raised'}>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-navy">
            {p.cuisine || 'Cuisine'}
          </p>
          <h3 className="mt-0.5 text-[18px] font-extrabold text-brand-navy">
            {p.name || 'Restaurant name'}
          </h3>
          <p className="mt-1 text-[13px] text-text-secondary">{p.location || 'Location'}</p>
          <p className="mt-2 text-[12px] text-text-secondary">{p.hours || 'Hours'}</p>
          {p.notes && <p className="mt-2 text-[13px] text-text-primary">{p.notes}</p>}
        </div>
      </div>
    )
  }

  const p = item.payload
  const metric = (key: 'calories'|'protein'|'carbs'|'fat', unit='') => {
    const value = p[key]
    return !Number.isFinite(value) || item.parityUnknownNutrition?.includes(key) || (unknownNutrition && !value) ? '—' : String(value)+unit
  }
  return (
    <div className={softCard
      ? 'overflow-hidden rounded-2xl border-0 bg-surface-card shadow-raised'
      : 'overflow-hidden rounded-2xl bg-surface-card shadow-raised'}>
      <div data-preview-image-frame className="relative aspect-square w-full overflow-hidden bg-[#F7F7F7]">
        <AppImage src={p.image} alt={p.title} className="block h-full w-full object-contain object-center" />
      </div>
      <div className="p-4">
        {item.kind === 'hack' && (
          <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-brand-navy">
            {item.payload.restaurant || 'Restaurant'}
          </p>
        )}
        <h3 className="text-[18px] font-extrabold text-brand-navy">{p.title || 'Untitled'}</h3>
        <p className="mt-1 text-[13px] text-text-secondary">
          {mealCategoryLabels[p.category]}
        </p>
        <p className="mt-2 text-[13px] text-text-primary">{p.description || 'Description…'}</p>

        <div className="mt-3 flex gap-4 border-t border-border-divider pt-3 text-[12px]">
          <Macro label="Cal" value={metric('calories')} color="text-text-primary" />
          <Macro label="Protein" value={metric('protein','g')} color="text-brand-navy" />
          <Macro label="Carbs" value={metric('carbs','g')} color="text-text-primary" />
          <Macro label="Fat" value={metric('fat','g')} color="text-text-primary" />
        </div>

        {item.kind === 'recipe' && (
          <div className="mt-3 border-t border-border-divider pt-3 text-[13px]">
            <p className="font-semibold text-text-primary">
              {item.payload.ingredients.length} ingredient
              {item.payload.ingredients.length === 1 ? '' : 's'} · {item.payload.steps.length}{' '}
              step{item.payload.steps.length === 1 ? '' : 's'} · {item.payload.time || '— min'} ·{' '}
              {item.payload.difficulty || 'Difficulty'}
            </p>
          </div>
        )}

        {item.kind === 'hack' && (
          <div className="mt-3 border-t border-border-divider pt-3">
            <p className="mb-1 text-[12px] font-semibold text-text-secondary">Order script</p>
            <ol className="list-decimal space-y-0.5 pl-4 text-[13px] text-text-primary">
              {item.payload.orderScript.length ? (
                item.payload.orderScript.map((line, i) => <li key={i}>{line}</li>)
              ) : (
                <li className="text-text-secondary">Nothing written yet</li>
              )}
            </ol>
            {item.payload.proTip && (
              <p className="mt-2 rounded-lg bg-background-warm p-2 text-[12px] text-text-primary">
                💡 {item.payload.proTip}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Macro({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div>
      <div className={`font-bold ${color}`}>{value}</div>
      <div className="text-text-secondary">{label}</div>
    </div>
  )
}
