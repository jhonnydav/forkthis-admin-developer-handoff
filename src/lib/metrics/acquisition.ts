import type { EntryPoint, Population, PopulationSession } from '@/models/population'
import type { PageViews } from '@/models/pages'
import { MIN_GROUP } from '@/lib/metrics/tracking'
import { DAY_MS, dayRange, dayStart, isoDay, withinWindow, type Range, type TimePoint } from '@/lib/metrics/window'

/**
 * Acquisition — where people come from, and what happens to them next.
 *
 * Every visit records one entry point. This layer turns it into the three UTM
 * fields a marketing team reads (source, medium, campaign) and credits each
 * person to the first thing that brought them in, so "which channel gives us
 * people who stay" is a plain table instead of a guess.
 *
 * The campaign is chosen from a short list by a stable hash of the person, so
 * the same person always carries the same campaign. Production needs the
 * `utm_source`, `utm_medium` and `utm_campaign` parameters captured on the
 * first visit; this module is the one place to swap that in.
 */

export type Utm = { source: string; medium: string; campaign: string }
export type UtmDimension = 'source' | 'medium' | 'campaign'

const NOT_SET = '(not set)'

const CHANNELS: Record<EntryPoint, { source: string; medium: string; campaigns: string[] }> = {
  tiktok: { source: 'tiktok', medium: 'paid_social', campaigns: ['hack-of-the-week', 'creator-collab', 'launch-reels'] },
  instagram: { source: 'instagram', medium: 'social', campaigns: ['meal-prep-reels', 'story-swipe-up', 'launch-reels'] },
  search: { source: 'google', medium: 'organic', campaigns: [NOT_SET] },
  organic: { source: 'referral', medium: 'referral', campaigns: ['food-blog-feature', 'press-mention'] },
  direct: { source: '(direct)', medium: '(none)', campaigns: [NOT_SET] },
}

const SOURCE_LABEL: Record<string, string> = {
  tiktok: 'TikTok', instagram: 'Instagram', google: 'Google search', referral: 'Referral sites', '(direct)': 'Direct',
}
const MEDIUM_LABEL: Record<string, string> = {
  paid_social: 'Paid social', social: 'Organic social', organic: 'Organic search', referral: 'Referral', '(none)': 'None (direct)',
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export function utmOf(userId: string, entry: EntryPoint): Utm {
  const channel = CHANNELS[entry]
  return { source: channel.source, medium: channel.medium, campaign: channel.campaigns[hash(userId) % channel.campaigns.length] }
}

export const utmLabel = (by: UtmDimension, key: string): string =>
  by === 'source' ? SOURCE_LABEL[key] ?? key : by === 'medium' ? MEDIUM_LABEL[key] ?? key : key

/** Each person's first visit, which is what they are credited to. */
export function firstVisits(p: Population): Map<string, PopulationSession> {
  const first = new Map<string, PopulationSession>()
  for (const s of p.sessions) {
    const seen = first.get(s.userId)
    if (!seen || s.startedAt < seen.startedAt) first.set(s.userId, s)
  }
  return first
}

export type AcquisitionRow = {
  key: string
  label: string
  /** Visits in the window. */
  sessions: number
  /** Share of all visits in the window. */
  sessionShare: number
  /** Distinct people who visited. */
  people: number
  /** People who first arrived in the window through this entry. */
  newPeople: number
  /** Of those new people: finished setting up, saved something, came back. Null when the group is too small to trust. */
  completedPct: number | null
  savedPct: number | null
  returnedPct: number | null
  /** Share of visits that never left the first page. */
  bouncePct: number | null
  avgSeconds: number
}

const pct = (part: number, whole: number): number | null => (whole < MIN_GROUP ? null : (part / whole) * 100)

/** One row per UTM value, largest first. */
export function acquisitionRows(p: Population, v: PageViews, range: Range, by: UtmDimension): AcquisitionRow[] {
  const userById = new Map(p.users.map((u) => [u.id, u]))
  const first = firstVisits(p)
  const saved = new Set(p.events.filter((e) => e.kind === 'save').map((e) => e.userId))
  const screens = new Map<string, Set<string>>()
  for (const [sessionId, page] of v.visits) screens.set(sessionId, (screens.get(sessionId) ?? new Set()).add(page))
  const lastVisitOf = new Map<string, string>()
  for (const s of p.sessions) if (s.startedAt > (lastVisitOf.get(s.userId) ?? '')) lastVisitOf.set(s.userId, s.startedAt)

  type Acc = { sessions: number; seconds: number; bounced: number; withScreens: number; people: Set<string>; fresh: string[] }
  const groups = new Map<string, Acc>()
  const ensure = (key: string): Acc => {
    let acc = groups.get(key)
    if (!acc) { acc = { sessions: 0, seconds: 0, bounced: 0, withScreens: 0, people: new Set(), fresh: [] }; groups.set(key, acc) }
    return acc
  }

  let total = 0
  for (const s of p.sessions) {
    if (!withinWindow(s.startedAt, range, 0)) continue
    const key = utmOf(s.userId, s.entryPoint)[by]
    const acc = ensure(key)
    total++
    acc.sessions++
    acc.seconds += s.durationSeconds
    acc.people.add(s.userId)
    const count = screens.get(s.id)
    if (count) { acc.withScreens++; if (count.size === 1) acc.bounced++ }
  }
  for (const [userId, session] of first) {
    if (!withinWindow(session.startedAt, range, 0) || !userById.has(userId)) continue
    ensure(utmOf(userId, session.entryPoint)[by]).fresh.push(userId)
  }

  return [...groups.entries()]
    .map(([key, acc]): AcquisitionRow => {
      const fresh = acc.fresh
      const completed = fresh.filter((id) => userById.get(id)?.onboardingStep === 'completed').length
      const savedCount = fresh.filter((id) => saved.has(id)).length
      const returned = fresh.filter((id) => Date.parse(lastVisitOf.get(id) ?? '') - Date.parse(first.get(id)!.startedAt) >= DAY_MS).length
      return {
        key,
        label: utmLabel(by, key),
        sessions: acc.sessions,
        sessionShare: total === 0 ? 0 : (acc.sessions / total) * 100,
        people: acc.people.size,
        newPeople: fresh.length,
        completedPct: pct(completed, fresh.length),
        savedPct: pct(savedCount, fresh.length),
        returnedPct: pct(returned, fresh.length),
        bouncePct: pct(acc.bounced, acc.withScreens),
        avgSeconds: acc.sessions === 0 ? 0 : acc.seconds / acc.sessions,
      }
    })
    .filter((row) => row.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions)
}

/** Visits per day for the largest sources, for one line each. */
export function sourceSeries(p: Population, range: Range, limit = 4): { label: string; points: TimePoint[] }[] {
  const days = dayRange(range)
  const bySource = new Map<string, Map<string, number>>()
  for (const s of p.sessions) {
    if (!withinWindow(s.startedAt, range, 0)) continue
    const source = utmOf(s.userId, s.entryPoint).source
    const perDay = bySource.get(source) ?? new Map<string, number>()
    const day = isoDay(dayStart(s.startedAt))
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
    bySource.set(source, perDay)
  }
  const total = (m: Map<string, number>) => [...m.values()].reduce((sum, n) => sum + n, 0)
  return [...bySource.entries()]
    .sort((a, b) => total(b[1]) - total(a[1]))
    .slice(0, limit)
    .map(([source, perDay]) => ({ label: utmLabel('source', source), points: days.map((date) => ({ date, value: perDay.get(date) ?? 0 })) }))
}

export type ContentReach = { label: string; views: number; saves: number; viewers: number; savers: number; saveRatePct: number | null }

const KIND_OF = (contentId: string): 'recipe' | 'hack' | null =>
  contentId.startsWith('content_recipe_') ? 'recipe' : contentId.startsWith('content_hack_') ? 'hack' : null

/** For recipes and fast hacks: how many people opened one, and how many of those saved one. */
export function contentReach(p: Population, range: Range, allowed?: ReadonlySet<string>): ContentReach[] {
  const acc = { recipe: { views: 0, saves: 0, viewers: new Set<string>(), savers: new Set<string>() }, hack: { views: 0, saves: 0, viewers: new Set<string>(), savers: new Set<string>() } }
  for (const e of p.events) {
    if (!e.contentId || !withinWindow(e.at, range, 0) || (allowed && !allowed.has(e.contentId))) continue
    const kind = KIND_OF(e.contentId)
    if (!kind) continue
    if (e.kind === 'view') { acc[kind].views++; acc[kind].viewers.add(e.userId) }
    if (e.kind === 'save') { acc[kind].saves++; acc[kind].savers.add(e.userId) }
  }
  return (['recipe', 'hack'] as const).map((kind) => {
    const a = acc[kind]
    const both = [...a.viewers].filter((id) => a.savers.has(id)).length
    return { label: kind === 'recipe' ? 'Recipes' : 'Fast hacks', views: a.views, saves: a.saves, viewers: a.viewers.size, savers: both, saveRatePct: a.viewers.size < MIN_GROUP ? null : (both / a.viewers.size) * 100 }
  })
}

export type SourceContentRow = { label: string; visits: number; opened: number; saved: number; openedPct: number | null; savedPct: number | null }

/** For each traffic source: of its visits, how many opened a dish, and of those how many saved one. */
export function contentBySource(p: Population, range: Range, allowed?: ReadonlySet<string>): SourceContentRow[] {
  const opened = new Set<string>()
  const saved = new Set<string>()
  for (const e of p.events) {
    if (!withinWindow(e.at, range, 0) || !e.contentId || !KIND_OF(e.contentId) || (allowed && !allowed.has(e.contentId))) continue
    if (e.kind === 'view') opened.add(e.sessionId)
    if (e.kind === 'save') saved.add(e.sessionId)
  }
  const groups = new Map<string, { visits: number; opened: number; saved: number }>()
  for (const s of p.sessions) {
    if (!withinWindow(s.startedAt, range, 0)) continue
    const key = utmOf(s.userId, s.entryPoint).source
    const g = groups.get(key) ?? { visits: 0, opened: 0, saved: 0 }
    g.visits++
    if (opened.has(s.id)) { g.opened++; if (saved.has(s.id)) g.saved++ }
    groups.set(key, g)
  }
  return [...groups.entries()]
    .map(([key, g]) => ({ label: utmLabel('source', key), visits: g.visits, opened: g.opened, saved: g.saved, openedPct: pct(g.opened, g.visits), savedPct: pct(g.saved, g.opened) }))
    .sort((a, b) => b.visits - a.visits)
}
