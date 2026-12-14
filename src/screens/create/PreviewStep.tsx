import { AppImage } from '@/components/AppImage'
import { Panel } from '@/components/ui'
import { mealCategoryLabels } from '@/data/seed'
import type { ContentItem } from '@/models/content'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>
const num = (value: number | undefined, unit = '') => value ? `${value}${unit}` : '—'

/** Full customer-facing layout, opened on demand to keep the review step short. */
export function DishDetailPreview({ draft, nutritionStale }: { draft: Dish; nutritionStale: boolean }) {
  const p = draft.payload
  const nutritionKnown = !!p.calories && !nutritionStale
  return <Panel as="section" padding="md" className="creator-detail-page" aria-label="Dish detail preview">
          <AppImage src={p.image} alt={p.title ? `${p.title}` : 'Dish photo'} className="creator-detail-photo" />
          <p className="creator-detail-alt">Photo description for screen readers: {p.title || 'not set yet'}</p>
          {draft.kind === 'hack' && <p className="creator-detail-eyebrow">{draft.payload.restaurant || 'Restaurant not set'}</p>}
          <h3 className="creator-detail-title">{p.title || 'Untitled'}</h3>
          <p className="creator-detail-meta">{mealCategoryLabels[p.category]}{draft.kind === 'recipe' ? ` · ${draft.payload.time || 'time not set'} · ${draft.payload.difficulty || 'difficulty not set'}` : ''}</p>
          <p className="creator-detail-text">{p.description || 'No description yet.'}</p>

          {draft.kind === 'recipe' && <>
            <h4 className="creator-detail-h">Ingredients</h4>
            {draft.payload.ingredients.length ? <ul className="creator-detail-list">{draft.payload.ingredients.map((line, i) => <li key={i}>{line}</li>)}</ul> : <p className="creator-detail-empty">No ingredients yet.</p>}
            <h4 className="creator-detail-h">Method</h4>
            {draft.payload.steps.length ? <ol className="creator-detail-list">{draft.payload.steps.map((line, i) => <li key={i}>{line}</li>)}</ol> : <p className="creator-detail-empty">No steps yet.</p>}
          </>}
          {draft.kind === 'hack' && <>
            <h4 className="creator-detail-h">How to order</h4>
            {draft.payload.orderScript.length ? <ol className="creator-detail-list">{draft.payload.orderScript.map((line, i) => <li key={i}>{line}</li>)}</ol> : <p className="creator-detail-empty">No ordering line yet.</p>}
            {draft.payload.proTip && <p className="creator-detail-text">Tip: {draft.payload.proTip}</p>}
            {draft.payload.goalBenefits.length > 0 && <><h4 className="creator-detail-h">Why it works</h4><ul className="creator-detail-list">{draft.payload.goalBenefits.map((line, i) => <li key={i}>{line}</li>)}</ul></>}
          </>}

          <h4 className="creator-detail-h">Nutrition per serving</h4>
          {nutritionKnown
            ? <dl className="creator-detail-nutrition"><div><dt>Calories</dt><dd>{num(p.calories)}</dd></div><div><dt>Protein</dt><dd>{num(p.protein, 'g')}</dd></div><div><dt>Carbs</dt><dd>{num(p.carbs, 'g')}</dd></div><div><dt>Fat</dt><dd>{num(p.fat, 'g')}</dd></div></dl>
            : <p className="creator-detail-empty">{nutritionStale ? 'Nutrition needs updating after your changes. It is not shown as final.' : 'Nutrition is not available yet.'}</p>}
        </Panel>
}
