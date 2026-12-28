import { Input } from "@/components/ui/Field";
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, MagnifyingGlass, X } from '@/theme/AdminGlyphs'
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
  const rail = useRef<HTMLDivElement>(null)
  const period = useRef(0)
  const previousSize = useRef(0)
  const middle = STARTERS.length

  useLayoutEffect(() => {
    const element = rail.current
    if (!element) return
    const measure = () => {
      const children = element.children
      const from = (children[0] as HTMLElement).offsetLeft
      const to = (children[middle] as HTMLElement).offsetLeft
      period.current = to - from
      if (!period.current) return
      const old = previousSize.current
      if (old !== period.current) {
        const logical = old ? (element.scrollLeft - old) / old : 0
        element.scrollLeft = period.current * (1 + logical)
        previousSize.current = period.current
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [middle])

  function snapLoop() {
    const element = rail.current
    const span = period.current
    if (!element || !span) return
    if (element.scrollLeft < span * 0.45) element.scrollLeft += span
    if (element.scrollLeft > span * 1.55) element.scrollLeft -= span
  }

  function step(direction: -1 | 1) {
    const element = rail.current
    if (!element) return
    const [first, second] = Array.from(element.children) as HTMLElement[]
    if (!first || !second) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    element.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft), behavior })
  }

  return <div className="mx-auto w-full max-w-5xl min-w-0 pb-12">
    <header className="pb-5 pt-1 text-center sm:pb-6">
      <h1 className="text-balance text-[clamp(1.65rem,3vw,2.35rem)] font-bold leading-tight tracking-tight text-brand-navy">What are you creating?</h1>
    </header>
    <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-5">
      {TYPES.map(({kind, name, copy, img}) =>
        <button type="button" key={kind} onClick={() => onChoose(kind)}
          className={`group flex min-w-0 flex-col items-center justify-between rounded-2xl border border-border-default bg-white px-2 pb-4 pt-2 text-center transition-colors hover:border-primary sm:px-5 sm:pb-5 ${FOCUS}`}>
          <img src={img} alt="" className="h-[clamp(5.7rem,16vw,11rem)] w-full object-contain" width="620" height="620" />
          <span className="mt-2 flex min-w-0 flex-col items-center gap-1">
            <span className="text-balance text-sm font-bold text-brand-navy sm:text-xl">{name}</span>
            <span className="text-balance text-[11px] leading-snug text-[#4E5C72] sm:text-sm">{copy}</span>
          </span>
          <span aria-hidden="true" className="mt-3 grid size-7 place-items-center rounded-full bg-background-warm text-accent-ink group-hover:bg-primary group-hover:text-white sm:size-8"><ArrowRight size={15} weight="bold" /></span>
        </button>)}
    </div>

    <section aria-labelledby={searchId + '-heading'} className="mt-7 min-w-0 sm:mt-8">
      <h2 id={searchId + '-heading'} className="mb-2 text-lg font-bold text-brand-navy sm:text-xl">Start from existing content</h2>
      <label htmlFor={searchId} className="sr-only">Search recipes and Fast Hacks</label>
      <div role="search" aria-label="Find a template" className="relative">
        <MagnifyingGlass aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
        <Input id={searchId} type="search" ref={searchRef} value={query} maxLength={120}
          onChange={event => setQuery(event.target.value)} placeholder="Search recipes and Fast Hacks"
          className="min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-white py-2.5 pl-10 pr-11 text-sm text-brand-navy placeholder:text-text-secondary focus:outline-2 focus:outline-offset-2 focus:outline-brand-navy [&::-webkit-search-cancel-button]:hidden" />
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

    <section aria-labelledby="quick-templates-heading" className="mt-7 min-w-0 sm:mt-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="quick-templates-heading" className="text-lg font-bold text-brand-navy sm:text-xl">Quick templates</h2>
        <div className="flex gap-1.5">
          <button type="button" aria-label="Previous template" onClick={() => step(-1)} className={CONTROL}><ArrowLeft size={16} /></button>
          <button type="button" aria-label="Next template" onClick={() => step(1)} className={CONTROL}><ArrowRight size={16} /></button>
        </div>
      </div>
      <div ref={rail} onScroll={snapLoop} data-testid="quick-templates-rail"
        className="relative flex min-w-0 gap-2.5 overflow-x-auto overscroll-x-contain rounded-xl pb-2 [scrollbar-width:none] sm:gap-3 [&::-webkit-scrollbar]:hidden"
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            step(event.key === 'ArrowLeft' ? -1 : 1)
          }
        }}>
        {[0,1,2].flatMap(copy => STARTERS.map((template, i) =>
          <button key={`${copy}-${i}`} type="button" onClick={() => onTemplate(template)}
            aria-hidden={copy !== 1 || undefined} tabIndex={copy === 1 ? 0 : -1}
            onMouseDown={copy === 1 ? undefined : event => event.preventDefault()}
            className={`flex w-[calc((100%-.625rem)/2)] shrink-0 flex-col overflow-hidden rounded-xl border border-border-default bg-white p-2 text-left transition-colors hover:border-primary sm:w-[calc((100%-1.5rem)/3)] lg:w-[calc((100%-2.25rem)/4)] ${FOCUS}`}>
            <img src={template.img} alt="" loading={copy === 1 ? 'eager' : 'lazy'} width="640" height="640" className="h-24 w-full object-contain sm:h-28" />
            <span className="w-full min-w-0 px-1 pb-1 pt-2">
              <span className="block truncate text-xs font-semibold leading-snug text-brand-navy sm:text-sm" title={template.title}>{template.title}</span>
              <span className="mt-0.5 line-clamp-2 break-words text-[11px] font-medium text-[#4E5C72]" title={template.chain || 'Home Recipe'}>{template.chain || 'Home Recipe'}</span>
            </span>
          </button>))}
      </div>
    </section>
  </div>
}
