import { recipes, fastHacks } from '@/data/seed'
import type { ContentItem, ContentStatus, Restaurant } from '@/models/content'

/**
 * Wraps the generated seed's raw `Recipe[]`/`FastHack[]` payloads (id, and
 * nothing else — see appData.ts) into `ContentItem`s with the lifecycle
 * fields the admin console needs (status, author, timestamps). This must be
 * deterministic, same reasoning as the population generator: a status that
 * reshuffles on reload isn't demoable, and it would make review diffs and
 * status filters lie between one render and the next.
 *
 * Not itself a generated file — `sync-content` only ever touches
 * `data/seed.ts`, so re-running it can never wipe hydration.
 */

const AUTHORS = ['maria.chen', 'sam.okafor', 'jordan.lee']

/** Cycled by index so every status is represented across the catalogue —
 * an all-published seed would leave the review queue and half the content
 * table's filters permanently empty. */
const STATUS_CYCLE: ContentStatus[] = [
  'published', 'published', 'in_review', 'draft', 'approved', 'unpublished',
]

const DAY_MS = 86_400_000
/** Frozen once at module load, not read per-call — `initialContentItems()`
 * must return byte-identical output across calls within the same session
 * (asserted in hydrate.test.ts), which `Date.now()` per-call would break. */
const NOW_MS = Date.now()
const STEP_DAYS = 2

/**
 * Ages for items awaiting review, in days.
 *
 * The uniform `index * 2 days` spacing below is right for the content
 * table, but `in_review` sits at every sixth position in the status cycle,
 * so in-review ages came out as 6, 18, 30, 42… — one item Aging and every
 * other one Overdue. A queue whose age pill reads Overdue on almost every
 * row grades nothing, and "oldest first" stops meaning anything when
 * everything is late.
 *
 * This curve puts real items in all three bands (Fresh under 3 days, Aging
 * over 3, Overdue over 14) with the shape a backlog actually has: mostly
 * recent, a thinning tail of things that have been sitting.
 */
// Ordered so that even a short backlog shows all three bands rather than a
// run of fresh items — the curve is walked in order, not sampled.
const REVIEW_AGE_DAYS = [2, 19, 6, 1, 38, 11, 4, 26, 9, 15]

/** Every item is dated strictly in the past relative to `NOW_MS`, oldest
 * index furthest back — a `createdAt` in the future produced a negative
 * "age" on the review queue the first time this ran. */
function timestampsFor(index: number): { createdAt: string; updatedAt: string } {
  const status = STATUS_CYCLE[index % STATUS_CYCLE.length]
  const days =
    status === 'in_review'
      ? // Ordinal within the in-review set, so the curve is walked in order
        // rather than sampled by raw index.
        REVIEW_AGE_DAYS[
          Math.floor(index / STATUS_CYCLE.length) % REVIEW_AGE_DAYS.length
        ]
      : (index + 1) * STEP_DAYS
  const created = NOW_MS - days * DAY_MS
  const updated = Math.min(created + (index % 5) * DAY_MS, NOW_MS)
  return { createdAt: new Date(created).toISOString(), updatedAt: new Date(updated).toISOString() }
}

/** Demo flavor only: every third cycle's `draft` item is framed as
 * "previously rejected, now back in draft for edits" rather than
 * "never submitted", so the content table has at least one example of a
 * rejection reason without a separate history concept the model doesn't
 * have. This is seed narrative, not a reducer invariant — the reducer
 * (below) is what actually enforces reason-on-reject for real edits. */
const REJECTED_CYCLE_INDEX = STATUS_CYCLE.indexOf('draft')

export const restaurants: Restaurant[] = deriveRestaurants(fastHacks)

/** Restaurant records don't exist in the consumer app (§6 — new to admin).
 * Derived by de-duplicating fastHacks' free-text `restaurant` field, per
 * D-6's migration note. Fixture location/cuisine/hours are admin-only
 * demo data, not sourced from anywhere real. */
function deriveRestaurants(hacks: typeof fastHacks): Restaurant[] {
  const FIXTURES: Record<string, Pick<Restaurant, 'cuisine' | 'location' | 'hours'>> = {
    Chipotle: { cuisine: 'Mexican', location: 'Multiple locations', hours: '10:45am–11pm daily' },
    Subway: { cuisine: 'Sandwiches', location: 'Multiple locations', hours: '8am–10pm daily' },
    "Domino's": { cuisine: 'Pizza', location: 'Multiple locations', hours: '10am–1am daily' },
    Sweetgreen: { cuisine: 'Salads', location: 'Multiple locations', hours: '10:30am–10pm daily' },
    'Chick-fil-A': { cuisine: 'Fast Food', location: 'Multiple locations', hours: '6:30am–10pm Mon–Sat' },
    'Panera Bread': { cuisine: 'Bakery Café', location: 'Multiple locations', hours: '6am–9pm daily' },
  }
  /** Mirrors `app-web`'s `RestaurantBrandMark` `ASSETS` map: only the chains
   * the catalogue has real artwork for. Subway's source file is an
   * unusable 16×16 favicon (see that component's comment), so it carries no
   * brand mark. Its image is instead an unbranded sandwich-shop interior
   * generated with Codex (2026-10-30) from the restaurant template in
   * `lib/prompt.ts` — no logo, signage or people — and, like every
   * restaurant image, it is admin-only. */
  const BRAND_IMAGES: Record<string, string> = {
    Chipotle: '/img/restaurants/chipotle',
    "Domino's": '/img/restaurants/dominos',
    Sweetgreen: '/img/restaurants/sweetgreen',
    'Chick-fil-A': '/img/restaurants/chick-fil-a',
    'Panera Bread': '/img/restaurants/panera-bread',
    Subway: '/img/restaurants/subway',
  }
  const seen = new Map<string, Restaurant>()
  for (const hack of hacks) {
    if (seen.has(hack.restaurant)) continue
    const fixture = FIXTURES[hack.restaurant] ?? {
      cuisine: 'Unspecified',
      location: 'Multiple locations',
      hours: 'Hours vary',
    }
    seen.set(hack.restaurant, {
      id: restaurantIdFor(hack.restaurant),
      name: hack.restaurant,
      ...fixture,
      ...(BRAND_IMAGES[hack.restaurant] ? { image: BRAND_IMAGES[hack.restaurant] } : {}),
    })
  }
  return [...seen.values()]
}

export function restaurantIdFor(name: string): string {
  return `restaurant_${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`
}

export function restaurantForHack(hack: { restaurant: string }): Restaurant | undefined {
  return restaurants.find((r) => r.id === restaurantIdFor(hack.restaurant))
}

function hydrateRecipes(): ContentItem[] {
  return recipes.map((payload, i) => ({
    kind: 'recipe' as const,
    id: `content_recipe_${payload.id}`,
    status: STATUS_CYCLE[i % STATUS_CYCLE.length],
    author: AUTHORS[i % AUTHORS.length],
    ...timestampsFor(i),
    ...(i % STATUS_CYCLE.length === REJECTED_CYCLE_INDEX
      ? { rejectionReason: 'Nutrition values need a second source before this goes live.' }
      : {}),
    payload,
  }))
}

function hydrateHacks(): ContentItem[] {
  const offset = recipes.length
  return fastHacks.map((payload, i) => ({
    kind: 'hack' as const,
    id: `content_hack_${payload.id}`,
    status: STATUS_CYCLE[(i + offset) % STATUS_CYCLE.length],
    author: AUTHORS[(i + offset) % AUTHORS.length],
    ...timestampsFor(i + offset),
    ...((i + offset) % STATUS_CYCLE.length === REJECTED_CYCLE_INDEX
      ? { rejectionReason: 'Order script needs the current menu price checked.' }
      : {}),
    payload,
  }))
}

function hydrateRestaurants(): ContentItem[] {
  const offset = recipes.length + fastHacks.length
  return restaurants.map((payload, i) => ({
    kind: 'restaurant' as const,
    id: `content_${payload.id}`,
    status: STATUS_CYCLE[(i + offset) % STATUS_CYCLE.length],
    author: AUTHORS[(i + offset) % AUTHORS.length],
    ...timestampsFor(i + offset),
    payload,
  }))
}

/** The full, deterministic initial catalogue. `contentStore` seeds
 * localStorage from this exactly once — after that, the reducer owns it. */
export function initialContentItems(): ContentItem[] {
  return [...hydrateRecipes(), ...hydrateHacks(), ...hydrateRestaurants()]
}
