import { Input } from "@/components/ui/Field";
import { useId, useRef, useState } from 'react'
import { ArrowRight, CookingPot, Storefront, MagnifyingGlass, X } from '@/theme/AdminGlyphs'
import { cardPhotoUrl } from '../cardPhoto'
import { API_BASE } from '../types'
import type { CatalogTemplate } from '../catalogTemplates'

export type StudioStarter = {
  type: 'food_hack' | 'recipe'
  title: string
  chain: string
  tags: string[]
  desc: string
  img: string
}

const food = (slug: string) => `/img/food-cards-v2/${slug}-640.webp`
const local = (slug: string) => `/img/create/${slug}.webp`
const recipe = (title: string, slug: string, desc: string, tags: string[] = []): StudioStarter =>
  ({ type: 'recipe', title, chain: '', tags, desc, img: food(slug) })
const hack = (title: string, chain: string, slug: string, desc: string): StudioStarter =>
  ({ type: 'food_hack', title, chain, tags: [], desc, img: local(slug) })

export const STARTERS: StudioStarter[] = [
  hack('Double Carnitas Bowl', 'Chipotle', 'carnitas-bowl', 'Carnitas, rice, beans, guacamole and salsa.'),
  recipe('Lemon Herb Salmon', '07-lemon-herb-salmon', 'Salmon with lemon, herbs, grains and roasted vegetables.'),
  hack('Crispy Chicken Deluxe', 'Chick-fil-A', 'crispy-chicken', 'Crispy chicken on a toasted bun with lettuce, tomato and pickles.'),
  recipe('Harvest Chicken Bowl', '04-harvest-bowl', 'Grilled chicken with grains, roasted vegetables and greens.'),
  hack('Lettuce-Wrap Burger', 'In-N-Out', 'lettuce-wrap-burger', 'Beef, lettuce, tomato and sauce in a lettuce wrap.'),
  recipe('Red Lentil Soup', '11-red-lentil-soup', 'Red lentils simmered with tomato and spices.'),
  recipe('Greek Yogurt & Berries', '09-greek-yogurt-berries', 'Plain Greek yogurt topped with mixed berries.'),
  hack('Cantina Chicken Tacos', 'Taco Bell', 'cantina-tacos', 'Chicken tacos with shredded cabbage and salsa.'),
  recipe('Chickpea Cucumber Salad', '15-chickpea-cucumber-salad', 'Chickpeas and cucumber with chopped vegetables.'),
  recipe('Tofu & Vegetable Stir-Fry', '12-tofu-vegetable-stir-fry', 'Golden tofu with colorful vegetables.'),
  recipe('Turkey Avocado Wrap', '10-turkey-avocado-wrap', 'A sliced wrap with turkey, avocado and greens.'),
  recipe('Overnight Oats & Apple', '17-overnight-oats-apple', 'Creamy overnight oats topped with pieces of apple.'),
]

const TYPES = [
  { kind: 'food_hack', name: 'Fast-Food Hack', copy: 'Customize a restaurant order.', img: local('fast-hack-hero') },
  { kind: 'recipe', name: 'Home Recipe', copy: 'Create a dish people can cook.', img: local('home-recipe-hero') },
] as const

const CONTROL = 'grid size-9 place-items-center rounded-full border border-border-default bg-white text-brand-navy transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-focus'

type TemplateResult = {
  id: string
  type: StudioStarter['type']
  title: string
  location: string
  image: string
  keywords: string
} & ({ starter: StudioStarter } | { source: CatalogTemplate })

const normalize = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const displayType = (type: StudioStarter['type']) => type === 'food_hack' ? 'Fast-Food Hack' : 'Home Recipe'
const titleKey = (title: string, type: StudioStarter['type']) => type + ':' + normalize(title)

function searchTemplates(query: string, catalog: readonly CatalogTemplate[]): TemplateResult[] {
  const terms = normalize(query).split(' ').filter(Boolean)
  if (!terms.length) return []
  const workspaceTitles = new Set(catalog.filter(item => !item.publishedCatalog).map(card => titleKey(card.title, card.card_type)))
  const available = catalog.filter(card => !card.publishedCatalog || !workspaceTitles.has(titleKey(card.title, card.card_type)))
  const catalogTitles = new Set(available.map(card => titleKey(card.title, card.card_type)))
  const records: TemplateResult[] = [
    ...available.map(source => ({
      id: 'catalog:' + source.id, type: source.card_type, title: source.title,
      location: source.card_type === 'food_hack' ? source.chain_or_prep : '',
      image: cardPhotoUrl(source.image_url, API_BASE),
      keywords: [source.subtitle, ...(source.dietary_tags ?? []), ...(source.ingredients ?? []).map(item => item.name), source.fast_hack_order?.order_name, ...(source.ingredientHints ?? [])].filter(Boolean).join(' '),
      source,
    })),
    ...STARTERS.filter(starter => !catalogTitles.has(titleKey(starter.title, starter.type))).map(starter => ({
      id: 'starter:' + titleKey(starter.title, starter.type), type: starter.type, title: starter.title,
      location: starter.chain, image: starter.img, keywords: [starter.desc, ...starter.tags].join(' '), starter,
    })),
  ]
  const normalizedQuery = normalize(query)
  return records
    .filter(result => {
      const keywords = normalize([result.title, result.location, displayType(result.type), result.type === 'food_hack' ? 'fast hack' : 'recipe', result.keywords].join(' '))
      return terms.every(term => keywords.includes(term))
    })
    .sort((a, b) => Number(normalize(b.title).startsWith(normalizedQuery)) - Number(normalize(a.title).startsWith(normalizedQuery)))
}

export function CreateEntry({ onChoose, onTemplate, onCatalogTemplate, catalog, catalogStatus }: {
  onChoose: (kind: StudioStarter['type']) => void
  onTemplate: (starter: StudioStarter) => void
  onCatalogTemplate: (source: CatalogTemplate) => void
  catalog: readonly CatalogTemplate[]
  catalogStatus: 'loading' | 'ready' | 'unavailable'
}) {
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const searchId = useId()
  const hasQuery = query.trim().length > 0
  const matches = searchTemplates(query, catalog)
  return <div className="mx-auto w-full max-w-5xl min-w-0 pb-12">
    <header className="pb-5 pt-1 text-center sm:pb-6">
      <h1 className="text-balance text-[clamp(1.65rem,3vw,2.35rem)] font-bold leading-tight tracking-tight text-brand-navy">What are you creating?</h1>
    </header>
    <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-5">
      {TYPES.map(({kind, name, copy, img}) =>
        <button type="button" key={kind} onClick={() => onChoose(kind)}
          className={`group flex min-w-0 flex-col items-stretch overflow-hidden rounded-2xl border border-border-default bg-white text-left transition-colors hover:border-accent-button ${FOCUS}`}>
          <span className="flex h-[clamp(7.5rem,18vw,15rem)] w-full items-center justify-center bg-[#F7F7F7]">
            <img src={img} alt="" className="h-full w-full object-contain" width="620" height="620" />
          </span>
          <span className="flex min-w-0 flex-1 items-center justify-between gap-2 p-3 sm:p-5">
            <span className="min-w-0 space-y-1">
              <span className="block text-balance text-base font-bold text-brand-navy sm:text-xl">{name}</span>
              <span className="block text-balance text-xs leading-snug text-text-secondary sm:text-sm">{copy}</span>
            </span>
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink group-hover:bg-accent-button group-hover:text-on-accent-button sm:size-10"><ArrowRight size={17} weight="bold" /></span>
          </span>
        </button>)}
    </div>

    <section aria-labelledby={searchId + '-heading'} className="mt-7 min-w-0 sm:mt-8">
      <h2 id={searchId + '-heading'} className="mb-2 text-lg font-bold text-brand-navy sm:text-xl">Start from existing content</h2>
      <label htmlFor={searchId} className="mb-1.5 block text-xs font-semibold text-text-secondary">Search recipes and Fast Hacks</label>
      <div role="search" aria-label="Find a template" className="relative">
        <MagnifyingGlass aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
        <Input id={searchId} type="search" ref={searchRef} value={query} maxLength={120}
          onChange={event => setQuery(event.target.value)} placeholder="Search dishes, restaurants or ingredients"
          className="min-h-12 w-full min-w-0 rounded-field border border-border-strong bg-white py-2.5 pl-10 pr-11 text-sm text-brand-navy placeholder:text-text-secondary [&::-webkit-search-cancel-button]:hidden" />
        {query && <button type="button" aria-label="Clear template search"
          onClick={() => { setQuery(''); searchRef.current?.focus() }}
          className={CONTROL + ' absolute right-1.5 top-1/2 -translate-y-1/2 border-0'}><X aria-hidden="true" size={16} /></button>}
      </div>
      {!hasQuery && <p className="mt-2 text-xs text-text-secondary">Use an existing card as a starting point without changing the original.</p>}
      {hasQuery && <>
        <p role="status" className="mb-2 mt-3 text-xs text-text-secondary">
          {catalogStatus === 'loading' ? 'Loading saved content… ' : catalogStatus === 'unavailable' ? 'Saved workbench cards are unavailable. Published content and quick templates are still searchable. ' : ''}
          {matches.length ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : catalogStatus !== 'loading' ? 'No matches. Try a dish, ingredient, or location.' : ''}
        </p>
        {matches.length > 0 && <ul aria-label="Matching templates" className="grid max-h-80 min-w-0 gap-2 overflow-y-auto rounded-xl p-0.5 sm:grid-cols-2">
          {matches.map(result => {
            const subtitle = displayType(result.type) + (result.location ? " · " + result.location : "") + ("starter" in result ? " · Quick template" : result.source.publishedCatalog ? " · Published" : "");
            return <li className="min-w-0" key={result.id}>
            <button type="button" aria-label={'Use ' + result.title + ' as a template'}
              onClick={() => 'source' in result ? onCatalogTemplate(result.source) : onTemplate(result.starter)}
              className={`flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border border-border-default bg-white p-2.5 text-left hover:border-brand-navy ${FOCUS}`}>
              {result.image && <img src={result.image} alt="" loading="lazy" width="44" height="44" className="size-11 shrink-0 rounded-lg bg-white object-contain" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-brand-navy" title={result.title}>{result.title}</span>
                <span className="mt-0.5 line-clamp-2 break-words text-xs text-text-secondary" title={subtitle}>{subtitle}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-brand-navy" />
            </button></li>})}
        </ul>}
      </>}
    </section>

    <section aria-labelledby="quick-templates-heading" className="mt-6 min-w-0 sm:mt-8">
      <h2 id="quick-templates-heading" className="mb-3 text-lg font-bold text-brand-navy sm:text-xl">Quick templates</h2>
      <div data-testid="quick-templates-rail" className="flex min-w-0 flex-wrap gap-2" onKeyDown={event=>{
        if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight")return
        const options=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"))
        const current=options.indexOf(document.activeElement as HTMLButtonElement)
        if(current<0||!options.length)return
        event.preventDefault()
        options[(current+(event.key==="ArrowRight"?1:-1)+options.length)%options.length]?.focus()
      }}>
        {STARTERS.map(template=><button key={titleKey(template.title,template.type)} type="button" onClick={()=>onTemplate(template)}
          aria-label={template.title+" · "+(template.chain||"Home Recipe")} title={template.title+" · "+(template.chain||"Home Recipe")}
          className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-border-default bg-white px-3 py-2 text-left text-xs font-semibold text-brand-navy transition-colors hover:border-accent-button hover:bg-accent-soft sm:text-sm ${FOCUS}`}>
          {template.type==="food_hack"?<Storefront size={16} aria-hidden/>:<CookingPot size={16} aria-hidden/>}
          <span className="min-w-0 truncate" title={template.title}>{template.title}</span>
        </button>)}
      </div>
    </section>
  </div>
}
