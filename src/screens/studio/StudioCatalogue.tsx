import { EmptyState } from '@/components/ui/Feedback'
import { ImageStatusBadge } from '@/components/ui/StatusBadge'
import { LiveMessage } from "@/components/ui"
import { Button } from "@/components/ui/Button"
import { Input, Select } from "@/components/ui/Field"
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'
import { AppImage } from '@/components/AppImage'
import { restaurantNameFor, titleFor } from '@/lib/contentDisplay'
import { IMAGE_STAGES as STAGES, imageProduction, type ImageStage as Stage } from '@/lib/imageProduction'
import { StudioNav } from './StudioNav'
import { useAssets } from '@/state/assetStore'
import { useContentItems } from '@/state/contentStore'
import { useStudioReviews } from '@/state/studioReviews'
import './StudioCatalogue.css'

const PAGE_SIZE = 20
type Scope = Stage | 'all'
type Meal = 'all' | 'hack' | 'recipe'
type Sort = 'priority' | 'name' | 'restaurant' | 'type'
const scopes: Scope[] = ['all', 'missing', 'review', 'approved', 'flagged']
const mealLabel = { recipe: 'Homemade recipe', hack: 'Fast hack' } as const
const dishPath = (id: string) => `/studio/advanced/${encodeURIComponent(id)}`

function CatalogueIcon({ name, size }: { name: IconName; size: number }) {
  return <HugeiconsIcon icon={AppIcons[name]} size={size} strokeWidth={1.8} aria-hidden />
}

export function StudioCatalogue() {
  const items = useContentItems()
  const assets = useAssets()
  const reviews = useStudioReviews()
  const [params, setParams] = useSearchParams()
  const scopeParam = params.get('stage')
  const scope: Scope = scopes.includes(scopeParam as Scope) ? scopeParam as Scope : 'all'
  const meal: Meal = params.get('meal') === 'hack' || params.get('meal') === 'recipe' ? params.get('meal') as Meal : 'all'
  const restaurant = params.get('restaurant') ?? ''
  const search = params.get('q') ?? ''
  const [sort, setSort] = useState<Sort>('priority')
  const [descending, setDescending] = useState(false)
  const [page, setPage] = useState(1)
  const [view, setView] = useState<'list' | 'grid'>('grid')
  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([key, value]) => value && value !== 'all' ? next.set(key, value) : next.delete(key))
    setParams(next, { replace: true }); setPage(1)
  }

  const rows = useMemo(() => items.flatMap((item) => {
    if (item.kind === 'restaurant') return []
    const { gap, stage } = imageProduction(item, assets, reviews[item.id])
    return [{ id: item.id, kind: item.kind, title: titleFor(item), restaurant: restaurantNameFor(item), category: item.payload.category,
      image: item.payload.image, published: item.status === 'published', gap, stage }]
  }), [items, assets, reviews])

  const totals = useMemo(() => rows.reduce((acc, row) => {
    acc[row.stage] += 1
    acc.covered += Number(!row.gap)
    acc.signedOff += Number(row.stage === 'approved' && !row.gap)
    return acc
  }, { missing: 0, review: 0, approved: 0, flagged: 0, covered: 0, signedOff: 0 }), [rows])
  const restaurants = useMemo(() => Array.from(new Set(rows.flatMap(row => row.restaurant ? [row.restaurant] : []))).sort((a, b) => a.localeCompare(b)), [rows])
  const percent = (count: number) => rows.length ? Math.round(count / rows.length * 100) : 0

  const filtered = useMemo(() => {
    const terms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
    return rows.filter(row => {
      const text = [row.title, row.category, row.restaurant, mealLabel[row.kind]].join(' ').toLocaleLowerCase()
      return (scope === 'all' || row.stage === scope)
        && (meal === 'all' || row.kind === meal)
        && (!restaurant || row.restaurant === restaurant)
        && terms.every(term => text.includes(term))
    }).sort((a, b) => {
      let result = 0
      if (sort === 'name') result = a.title.localeCompare(b.title)
      if (sort === 'type') result = mealLabel[a.kind].localeCompare(mealLabel[b.kind])
      if (sort === 'restaurant') result = (a.restaurant ?? '').localeCompare(b.restaurant ?? '')
      if (sort === 'priority') result = STAGES[a.stage].rank - STAGES[b.stage].rank || Number(b.published) - Number(a.published)
      return (descending ? -result : result) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
    })
  }, [rows, scope, meal, restaurant, search, sort, descending])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const start = (current - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  const next = useMemo(() => rows.filter(row => row.stage !== 'approved' || row.gap).sort((a, b) =>
    STAGES[a.stage].rank - STAGES[b.stage].rank || Number(b.published) - Number(a.published) || a.title.localeCompare(b.title),
  )[0], [rows])
  const defaultFilters = scope === 'all' && meal === 'all' && !restaurant && !search
  function clear() {
    update({ stage: '', meal: '', restaurant: '', q: '' })
  }
  function sortable(label: string, key: Sort) {
    const active = sort === key
    const ascending = !descending
    return <th scope="col" aria-sort={active ? ascending ? 'ascending' : 'descending' : undefined}>
      <Button variant="plain" type="button" className="sc-column-sort" onClick={() => {
        if (active) setDescending(!descending)
        else { setSort(key); setDescending(false) }
        setPage(1)
      }}>{label}{active && <CatalogueIcon name={ascending ? 'up' : 'down'} size={13} />}</Button>
    </th>
  }

  return (
    <section className="studio-catalogue" aria-labelledby="studio-catalogue-title">
      <StudioNav active="queue" />

      <header className="sc-header">
        <div>
          <h1 id="studio-catalogue-title">Image catalogue</h1>
          <p>Choose a dish to create or review its image.</p>
        </div>
        <div className="sc-header-actions">
          <Link className="sc-button sc-primary" to="/create">Create a recipe or fast hack</Link>
        </div>
      </header>

      {next && <section className="sc-next" aria-labelledby="sc-next-title">
        <div className="sc-next-image">{next.image && next.gap !== 'none' ? <AppImage src={next.image} alt="" /> : <CatalogueIcon name="camera" size={26} />}</div>
        <div className="sc-next-copy"><span className="sc-next-label">Suggested next</span><h2 id="sc-next-title">{next.title || 'Untitled draft'}</h2><p>{next.restaurant || mealLabel[next.kind]} · {next.gap === 'simulated' ? 'Demo image needs replacement' : STAGES[next.stage].label}</p></div>
        <Link className="sc-button sc-primary" to={dishPath(next.id)}>{next.gap ? 'Create image' : 'Review image'} <CatalogueIcon name="next" size={16} /></Link>
      </section>}

      <details><summary className="sc-summary-toggle">Image progress</summary><section className="sc-summary" aria-label="Catalogue readiness">
        <div className="sc-stat"><div className="sc-stat-label"><CatalogueIcon name="contentManagement" size={16} /> Dishes in catalogue</div><strong>{rows.length.toLocaleString()}</strong><p>{rows.filter(row => row.kind === 'hack').length} fast hacks · {rows.filter(row => row.kind === 'recipe').length} recipes</p></div>
        <div className="sc-stat"><div className="sc-stat-label"><CatalogueIcon name="media" size={16} /> Image coverage</div><strong>{percent(totals.covered)}%</strong>
          <progress aria-label="Images attached" max={Math.max(1, rows.length)} value={totals.covered} />
          <p>{totals.covered.toLocaleString()} of {rows.length.toLocaleString()} dishes have an image</p>
        </div>
        <div className="sc-stat"><div className="sc-stat-label"><CatalogueIcon name="check" size={16} /> Visual sign-off</div><strong>{totals.signedOff.toLocaleString()}</strong>
          <progress aria-label="Images signed off" max={Math.max(1, rows.length)} value={totals.signedOff} />
          <p>{percent(totals.signedOff)}% of the catalogue approved</p>
        </div>
        <div className="sc-stat"><div className="sc-stat-label"><CatalogueIcon name="alert" size={16} /> Needs attention</div><strong>{(totals.missing + totals.flagged).toLocaleString()}</strong><p>{totals.missing} need an image · {totals.flagged} flagged</p></div>
      </section></details>

      <section className="sc-queue" aria-labelledby="sc-queue-title">
        <div className="sc-queue-head">
          <div><h2 id="sc-queue-title">All dishes</h2><p>Find a dish and open its image workspace.</p></div>
          <div className="sc-view-toggle" aria-label="Queue view" role="group"><Button variant="plain" type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><CatalogueIcon name="recipe" size={15} /> List</Button><Button variant="plain" type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><CatalogueIcon name="media" size={15} /> Grid</Button></div>
        </div>
        <div className="sc-tabs" aria-label="Image status filters" role="group">
          {scopes.map(key => <Button variant="plain" className="sc-tab" type="button" key={key} aria-pressed={scope === key} onClick={() => { update({ stage: key }) }}>
            {key === 'all' ? 'All dishes' : STAGES[key].label}<span>{(key === 'all' ? rows.length : totals[key]).toLocaleString()}</span>
          </Button>)}
        </div>
        <div className="sc-filters">
          <label className="sc-search"><CatalogueIcon name="search" size={17} /><Input unstyled value={search} onChange={e => { update({ q: e.target.value }) }} type="search" aria-label="Search dishes" placeholder="Search dishes, categories, restaurants…" /></label>
          <Select unstyled aria-label="Meal type" value={meal} onChange={e => {
            const value = e.target.value as Meal
            update({ meal: value, ...(value === 'recipe' ? { restaurant: '' } : {}) })
          }}>
            <option value="all">All meal types</option><option value="hack">Fast Hacks</option><option value="recipe">Homemade Recipes</option>
          </Select>
          <Select unstyled aria-label="Restaurant" disabled={meal === 'recipe'} value={restaurant} onChange={e => { update({ restaurant: e.target.value }) }}>
            <option value="">All restaurants</option>{restaurants.map(name => <option key={name}>{name}</option>)}
          </Select>
          {!defaultFilters && <Button variant="plain" className="sc-button sc-plain" type="button" onClick={clear}>Clear filters</Button>}
        </div>

        {visible.length ? view === 'grid' ? <ul className="sc-grid" aria-label="Dish image cards">
          {visible.map(row => <li key={row.id} className="sc-image-card">
            <Link to={dishPath(row.id)} className="sc-card-image" aria-label={`Open workspace for ${row.title}`}>
              {row.image && row.gap !== 'none' ? <AppImage src={row.image} alt={row.title} /> : <span><CatalogueIcon name="camera" size={28} /><small>Ready for a new image</small></span>}
              {row.gap === 'simulated' && <span className="sc-demo-tag">Preview image</span>}
            </Link>
            <div className="sc-card-body"><ImageStatusBadge stage={row.stage} simulated={row.gap === 'simulated'} /><h3><Link to={dishPath(row.id)}>{row.title || 'Untitled draft'}</Link></h3><p>{row.restaurant || mealLabel[row.kind]}</p><Link className="sc-card-action" to={dishPath(row.id)}>{row.gap ? 'Create image' : 'Review image'} <CatalogueIcon name="next" size={14} /></Link></div>
          </li>)}
        </ul> : (
          <div className="sc-table-wrap" role="region" aria-label="Dish results" tabIndex={0}>
            <table className="sc-table">
              <caption className="sr-only">Image production queue. Sort by selecting a column header.</caption>
              <thead><tr>{sortable('Dish', 'name')}{sortable('Meal type', 'type')}{sortable('Restaurant', 'restaurant')}{sortable('Image status', 'priority')}<th scope="col">Coverage</th><th scope="col"><span className="sr-only">Open workspace</span></th></tr></thead>
              <tbody>
                {visible.map(row => {
                  return <tr key={row.id}>
                    <td><div className="sc-dish">
                      <span className="sc-thumb">{row.image && row.gap !== 'none'
                        ? <AppImage alt="" className="sc-dish-image" src={row.image} />
                        : <CatalogueIcon name="media" size={19} />}</span>
                      <span><Link className="sc-dish-title" to={dishPath(row.id)}>{row.title}</Link><span className="sc-dish-meta">{row.category || (row.published ? 'Published dish' : 'Unpublished dish')}</span><span className="sc-dish-compact">{row.restaurant ?? mealLabel[row.kind]}</span></span>
                    </div></td>
                    <td>{mealLabel[row.kind]}</td><td>{row.restaurant || '—'}</td>
                    <td><ImageStatusBadge stage={row.stage} simulated={row.gap === 'simulated'} /></td>
                    <td>{row.gap === 'simulated' ? 'Placeholder' : row.gap ? 'No image' : 'Image attached'}</td>
                    <td><Link className="sc-icon-link" to={dishPath(row.id)} aria-label={`Open workspace for ${row.title}`}><CatalogueIcon name="next" size={17} /></Link></td>
                  </tr>
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState className="sc-empty" headingLevel={3} title={rows.length ? 'No matching dishes' : 'No dishes in the catalogue yet'}
          description={rows.length ? 'Try a different search or remove a filter.' : 'Import Fast Hacks or Homemade Recipes to start the image queue.'}
          actions={rows.length ? <Button variant="plain" className="sc-button" type="button" onClick={clear}>Reset filters</Button> : <Link className="sc-button" to="/content/import">Import content</Link>} />}

        <footer className="sc-pagination">
          <LiveMessage as="p" role="status">{filtered.length ? `${start + 1}–${start + visible.length} of ${filtered.length.toLocaleString()} dishes` : '0 dishes'}</LiveMessage>
          {pages > 1 && <div className="sc-page-actions">
            <Button variant="plain" type="button" className="sc-icon-link" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}><CatalogueIcon name="back" size={16} /></Button>
            <span>Page {current} of {pages}</span>
            <Button variant="plain" type="button" className="sc-icon-link" aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)}><CatalogueIcon name="next" size={16} /></Button>
          </div>}
        </footer>
      </section>
      <p className="production-local"><CatalogueIcon name="info" size={15} /> Image approvals and preset rules apply across the catalogue. Preview images cannot be published.</p>
    </section>
  )
}
