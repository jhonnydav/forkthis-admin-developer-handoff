#!/usr/bin/env node
/**
 * §5 — the synthetic population, the critical path for five of eight
 * sections (Overview, Users & Growth, Engagement, Content Performance,
 * AI & Search Insights). One deterministic dataset: users, their sessions
 * over a 90-day window, and events within those sessions. Every analytics
 * screen is a pure function over this file — nothing is invented per
 * section, so cross-section totals can never silently disagree (D-10).
 *
 * Deterministic on purpose: a fixed inline PRNG (mulberry32), not
 * Math.random(), so numbers are stable across runs and reviews and the
 * cross-section consistency test has something fixed to assert against.
 *
 *   npm run generate-population
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const OUT = join(here, '../src/data/population.ts')

const SEED = 0x5eed_f01c
const NOW = new Date('2026-09-05T00:00:00.000Z')
const WINDOW_DAYS = 90
const USER_COUNT = 320

// ── deterministic PRNG ──────────────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(SEED)
const pick = (arr) => arr[Math.floor(rand() * arr.length)]
const weightedPick = (entries) => {
  // entries: [value, weight][]
  const total = entries.reduce((s, [, w]) => s + w, 0)
  let r = rand() * total
  for (const [value, w] of entries) {
    r -= w
    if (r <= 0) return value
  }
  return entries[entries.length - 1][0]
}
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min
const daysAgo = (n) => new Date(NOW.getTime() - n * 86_400_000)
const isoDate = (d) => d.toISOString().slice(0, 10)

const COUNTRIES = [
  ['US', 46], ['UK', 12], ['Canada', 9], ['Australia', 7], ['Germany', 5],
  ['Ireland', 4], ['Philippines', 4], ['South Africa', 3], ['India', 3],
  ['Brazil', 3], ['UAE', 2], ['Singapore', 2],
]

const PLATFORMS = [['ios', 58], ['android', 27], ['web', 15]]

const ONBOARDING_STEPS = [
  'not_started', 'step_1', 'step_2', 'step_3', 'step_4', 'step_5', 'step_6', 'completed',
]
// Funnel drop-off: each step is reached by fewer users than the last.
const ONBOARDING_WEIGHTS = [
  ['not_started', 6], ['step_1', 4], ['step_2', 5], ['step_3', 6],
  ['step_4', 7], ['step_5', 6], ['step_6', 8], ['completed', 58],
]

const ENTRY_POINTS = [
  ['organic', 30], ['tiktok', 28], ['instagram', 24], ['search', 12], ['direct', 6],
]

const EVENT_KINDS = [
  ['view', 55], ['save', 18], ['search', 16], ['assistant_turn', 8], ['publish', 3],
]

const SEARCH_QUERIES = [
  'keto fast food', 'low fodmap dinner', 'high protein breakfast', 'gluten free pasta',
  'chipotle order for weight loss', 'starbucks low calorie drink', 'pcos friendly snacks',
  'post workout meal', 'dairy free smoothie', 'zero sugar dessert', 'panera bread bowl calories',
  'in n out order hack', 'meal prep sunday', 'anti inflammatory recipes', 'low carb taco bell',
]

const MODELS = ['claude-fable-5-1', 'claude-haiku-4-5']

/**
 * Content ids, read out of the generated seed rather than invented, so
 * Content Performance (A-13) ranks items that actually exist — a top-content
 * table listing ids the catalogue has never heard of is worse than no table.
 *
 * The `content_<kind>_<innerId>` shape must match how `lib/hydrate.ts`
 * derives outer ids; a test asserts every referenced id resolves.
 */
function contentIdsFromSeed() {
  const seed = readFileSync(join(here, '..', 'src', 'data', 'seed.ts'), 'utf8')
  const sliceIds = (startMarker, endMarker) => {
    const from = seed.indexOf(startMarker)
    const to = endMarker ? seed.indexOf(endMarker, from) : seed.length
    return [...seed.slice(from, to === -1 ? seed.length : to).matchAll(/^    id: '([^']+)'/gm)].map(
      (m) => m[1],
    )
  }
  const hacks = sliceIds('export const fastHacks', 'export const recipes')
  const recipes = sliceIds('export const recipes', null)
  return [
    ...hacks.map((id) => `content_hack_${id}`),
    ...recipes.map((id) => `content_recipe_${id}`),
  ]
}

const CONTENT_IDS = contentIdsFromSeed()
if (CONTENT_IDS.length === 0) {
  throw new Error('generate-population: found no content ids in seed.ts — refusing to write a fixture with nothing to rank')
}

/** A few items carry most of the attention and a few carry almost none —
 * a uniform draw would make every "top content" ranking a coin flip and
 * hide the underperformers A-13 exists to surface. */
function weightedContentId() {
  const skew = rand() ** 2 // biased toward the front of the list
  return CONTENT_IDS[Math.floor(skew * CONTENT_IDS.length)]
}


// ── users ────────────────────────────────────────────────────────────────
const users = []
for (let i = 0; i < USER_COUNT; i++) {
  const signupDaysAgo = int(0, WINDOW_DAYS)
  users.push({
    id: `u_${String(i + 1).padStart(4, '0')}`,
    signupDate: isoDate(daysAgo(signupDaysAgo)),
    country: weightedPick(COUNTRIES),
    platform: weightedPick(PLATFORMS),
    onboardingStep: weightedPick(ONBOARDING_WEIGHTS),
  })
}

// ── sessions + events ────────────────────────────────────────────────────
const sessions = []
const events = []
let sessionSeq = 0
let eventSeq = 0

for (const user of users) {
  const signupTime = new Date(`${user.signupDate}T00:00:00.000Z`).getTime()
  const activeDaysAvailable = Math.max(1, Math.floor((NOW.getTime() - signupTime) / 86_400_000))
  // Stickiness varies by onboarding depth — someone who finished the
  // questionnaire returns more; this is what makes the funnel section and
  // the stickiness section agree when read side by side.
  const completedSteps = ONBOARDING_STEPS.indexOf(user.onboardingStep)
  const baseSessions = Math.round((completedSteps / 7) * int(2, 6) + int(0, 2))
  const sessionCount = Math.min(activeDaysAvailable, Math.max(0, baseSessions))

  for (let s = 0; s < sessionCount; s++) {
    const offsetDays = int(0, activeDaysAvailable - 1)
    const startedAt = new Date(signupTime + offsetDays * 86_400_000 + int(0, 86_399) * 1000)
    if (startedAt.getTime() > NOW.getTime()) continue
    const durationSeconds = int(30, 1800)
    const sessionId = `s_${String(++sessionSeq).padStart(6, '0')}`
    sessions.push({
      id: sessionId,
      userId: user.id,
      startedAt: startedAt.toISOString(),
      durationSeconds,
      entryPoint: weightedPick(ENTRY_POINTS),
    })

    const eventCount = int(1, 6)
    for (let e = 0; e < eventCount; e++) {
      const kind = weightedPick(EVENT_KINDS)
      const at = new Date(startedAt.getTime() + int(0, durationSeconds) * 1000).toISOString()
      const event = {
        id: `e_${String(++eventSeq).padStart(7, '0')}`,
        sessionId,
        userId: user.id,
        kind,
        at,
      }
      if (kind === 'view' || kind === 'save' || kind === 'publish') {
        event.contentId = weightedContentId()
      }
      if (kind === 'search') {
        event.query = pick(SEARCH_QUERIES)
        // A handful of queries are deliberately zero-result — that's the
        // signal AI & Search Insights (§7) is built to surface.
        event.resultCount = rand() < 0.18 ? 0 : int(1, 40)
      }
      if (kind === 'assistant_turn') {
        event.tokenCount = int(80, 900)
        event.model = pick(MODELS)
        event.hitScopeBoundary = rand() < 0.12
      }
      events.push(event)
    }
  }
}

// ── goals ────────────────────────────────────────────────────────────────
/**
 * Assigned in a post-pass from its OWN generator, deliberately.
 *
 * Drawing a goal inside the user loop would consume from `rand()` and shift
 * every subsequent draw — countries, platforms, onboarding steps, and the
 * whole session and event stream would come out different. Adding a field
 * would then silently restate every number in the console, and the client
 * has already reviewed those. A separate stream leaves the existing data
 * byte-identical; verify with a session/event count diff after regenerating.
 *
 * Keys match `app-web`'s `Goal` union exactly. Weighted towards weight loss,
 * which is what a fast-food-nutrition product attracts; `recomp` is the
 * newest option and the smallest share.
 */
const goalRand = mulberry32(0x604_1a11)
const GOALS = [['lose', 52], ['maintain', 20], ['gain', 18], ['recomp', 10]]
for (const user of users) {
  const total = GOALS.reduce((s, [, w]) => s + w, 0)
  let r = goalRand() * total
  user.goal = GOALS[GOALS.length - 1][0]
  for (const [value, w] of GOALS) {
    r -= w
    if (r <= 0) {
      user.goal = value
      break
    }
  }
}

// ── write ────────────────────────────────────────────────────────────────
const banner = `/**
 * GENERATED by \`npm run generate-population\` (§5). Do not hand-edit —
 * re-run the script instead. Fixed seed (0x${SEED.toString(16)}), so these
 * numbers are stable across runs: the cross-section consistency test and
 * the review-detail diff both depend on that.
 *
 * Generated: ${new Date().toISOString()}
 */
import type { Population } from '@/models/population'

export const population: Population = ${JSON.stringify({
  seed: SEED,
  generatedAt: new Date().toISOString(),
  users,
  sessions,
  events,
})}
`

writeFileSync(OUT, banner)
console.log(
  `generate-population: wrote ${OUT} — ${users.length} users, ${sessions.length} sessions, ${events.length} events`,
)
