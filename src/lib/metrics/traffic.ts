import type { Population } from '@/models/population'
import { byGoal, newSignups, retentionCohorts } from '@/lib/metrics/users'
import { entryPoints, sessionCount } from '@/lib/metrics/engagement'
import { TIME_BLOCKS, timeOfDay } from '@/lib/metrics/tracking'
import { weekOneRetention } from '@/lib/metrics/readout'
import { withinWindow, type Range, type Slice } from '@/lib/metrics/window'

/**
 * Traffic and who is behind it (2026-11-01).
 *
 * The client asked for three plain things: how much traffic there is, who is
 * active, and who is using the app. Everything here is a pure function over
 * the population like the rest of `lib/metrics`, so a figure on the Overview
 * cannot disagree with the detail pages.
 */

const PLATFORM_LABEL: Record<string, string> = { ios: 'iPhone (iOS)', android: 'Android', web: 'Website' }

/** Everyone who has ever signed up, whether or not they came back. */
export const totalPeople = (p: Population): number => p.users.length

export type ActiveBreakdown = {
  /** Distinct people with at least one visit in the window. */
  active: number
  /** Active people who signed up inside the window. */
  newlyJoined: number
  /** Active people who signed up before it. */
  returning: number
  /** Share of active people on each device, largest first. */
  devices: Slice[]
  /** Share of active people in each country, largest first. */
  countries: Slice[]
}

/** Who the active people are: new or returning, on what, and from where. */
export function activeBreakdown(p: Population, range: Range): ActiveBreakdown {
  const ids = new Set<string>()
  for (const s of p.sessions) if (withinWindow(s.startedAt, range, 0)) ids.add(s.userId)

  const devices = new Map<string, number>()
  const countries = new Map<string, number>()
  let newlyJoined = 0
  for (const u of p.users) {
    if (!ids.has(u.id)) continue
    devices.set(u.platform, (devices.get(u.platform) ?? 0) + 1)
    countries.set(u.country, (countries.get(u.country) ?? 0) + 1)
    if (withinWindow(`${u.signupDate}T00:00:00.000Z`, range, 0)) newlyJoined++
  }
  const ranked = (m: Map<string, number>, label: (k: string) => string): Slice[] =>
    [...m.entries()]
      .map(([k, value]) => ({ label: label(k), value }))
      .sort((a, b) => b.value - a.value)

  return {
    active: ids.size,
    newlyJoined,
    returning: ids.size - newlyJoined,
    devices: ranked(devices, (k) => PLATFORM_LABEL[k] ?? k),
    countries: ranked(countries, (k) => k),
  }
}

export type Insight = {
  key: string
  /** The business area the decision belongs to. */
  area: 'Marketing' | 'Product' | 'Timing' | 'Content' | 'Markets' | 'Keeping people'
  /** What the numbers say, in a sentence. */
  finding: string
  /** The decision it points to. */
  decision: string
  href: string
  linkLabel: string
}

const pct = (part: number, whole: number): number => (whole === 0 ? 0 : Math.round((part / whole) * 100))
const sum = (s: Slice[]): number => s.reduce((t, x) => t + x.value, 0)

/**
 * Decisions the client can take from the data, each with the figure behind it.
 * Empty when there is too little data to say anything, rather than guessing.
 */
export function businessInsights(p: Population, range: Range): Insight[] {
  const out: Insight[] = []

  const channels = entryPoints(p, range)
  if (channels[0] && sessionCount(p, range) > 0) {
    const share = pct(channels[0].value, sum(channels))
    out.push({
      key: 'channel',
      area: 'Marketing',
      finding: `${channels[0].label} brings ${share}% of visits${channels[1] ? `, ahead of ${channels[1].label} (${pct(channels[1].value, sum(channels))}%)` : ''}.`,
      decision: `Spend promotion time and budget where people already arrive from, and test the weakest channel before cutting it.`,
      href: '/users',
      linkLabel: 'See people',
    })
  }

  const { devices, countries, active } = activeBreakdown(p, range)
  if (devices[0] && active > 0) {
    out.push({
      key: 'device',
      area: 'Product',
      finding: `${pct(devices[0].value, active)}% of active people use ${devices[0].label}.`,
      decision: `Test every new feature on ${devices[0].label} first, and give it the most polish.`,
      href: '/users',
      linkLabel: 'See people',
    })
  }

  const times = timeOfDay(p, range)
  const busiest = [...times].sort((a, b) => b.value - a.value)[0]
  if (busiest) {
    const block = TIME_BLOCKS.find((b) => b.label === busiest.label)
    out.push({
      key: 'timing',
      area: 'Timing',
      finding: `${Math.round(busiest.value)}% of visits start in the ${(block?.label ?? busiest.label).split(' ')[0].toLowerCase()}.`,
      decision: `Send reminders and publish new recipes and posts shortly before this time.`,
      href: '/users',
      linkLabel: 'See people',
    })
  }

  const goals = byGoal(p)
  const goalTotal = sum(goals)
  if (goals[0] && goalTotal > 0) {
    out.push({
      key: 'goal',
      area: 'Content',
      finding: `${pct(goals[0].value, goalTotal)}% of people joined to “${goals[0].label.toLowerCase()}”.`,
      decision: `Make the next batch of recipes and fast hacks for this goal, and check the quieter goals are still worth covering.`,
      href: '/content/recipes',
      linkLabel: 'Open the catalogue',
    })
  }

  if (countries[0] && active > 0) {
    out.push({
      key: 'market',
      area: 'Markets',
      finding: `${pct(countries[0].value, active)}% of active people are in ${countries[0].label}${countries[1] ? `; next is ${countries[1].label} (${pct(countries[1].value, active)}%)` : ''}.`,
      decision: `Add restaurants and recipes that are local to these countries before expanding to new ones.`,
      href: '/users',
      linkLabel: 'See people',
    })
  }

  const w1 = weekOneRetention(retentionCohorts(p))
  if (w1 !== null) {
    out.push({
      key: 'retention',
      area: 'Keeping people',
      finding: `${Math.round(w1)}% of new people are still using the app the week after they join${newSignups(p, range) > 0 ? `, out of ${newSignups(p, range)} who joined recently` : ''}.`,
      decision:
        w1 < 30
          ? `Most people leave in the first week. Improve the first days: reminders, a first win, and fewer set-up steps.`
          : `People who join tend to stay. Put effort into bringing in more of them.`,
      href: '/users',
      linkLabel: 'See people',
    })
  }

  return out
}
