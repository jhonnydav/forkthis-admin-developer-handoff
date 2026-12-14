import type { Population } from '@/models/population'
import { withinWindow, type Range, type Slice } from '@/lib/metrics/window'

/**
 * Search demand.
 *
 * What was AI & Search Insights (A-14); the assistant and cost metrics went
 * with that section when it was removed. What survives is the demand signal
 * — searches that came back empty — which was never really an AI metric:
 * it is content coverage seen from the user's side, and it now lives with
 * the other coverage views on Content Performance.
 */

/**
 * The assistant, which until now had no panel anywhere in the console.
 *
 * `tokenCount`, `model` and `hitScopeBoundary` are carried on every
 * `assistant_turn` event and were read by nothing — the assistant's entire
 * representation was one bar in the feature-usage list. These four numbers
 * are the ones that answer a question someone can act on.
 */
export type AssistantStats = {
  turns: number
  /** Sessions with at least one turn, as a share of sessions in the window. */
  reachPct: number
  turnsPerUsingSession: number
  /** Turns the assistant refused because the question left its scope. */
  boundaryTurns: number
  boundaryPct: number
  tokensPerTurn: number
}

export function assistantStats(p: Population, range: Range, back = 0): AssistantStats {
  const sessionsInWindow = new Set(
    p.sessions.filter((s) => withinWindow(s.startedAt, range, back)).map((s) => s.id),
  )
  const turns = p.events.filter(
    (e) => e.kind === 'assistant_turn' && sessionsInWindow.has(e.sessionId),
  )
  const using = new Set(turns.map((e) => e.sessionId))
  const boundaryTurns = turns.filter((e) => e.hitScopeBoundary).length
  const tokens = turns.reduce((sum, e) => sum + (e.tokenCount ?? 0), 0)
  return {
    turns: turns.length,
    reachPct: sessionsInWindow.size === 0 ? 0 : (using.size / sessionsInWindow.size) * 100,
    turnsPerUsingSession: using.size === 0 ? 0 : turns.length / using.size,
    boundaryTurns,
    boundaryPct: turns.length === 0 ? 0 : (boundaryTurns / turns.length) * 100,
    tokensPerTurn: turns.length === 0 ? 0 : tokens / turns.length,
  }
}

export type ModelRow = { model: string; turns: number; boundaryPct: number; tokensPerTurn: number }

/**
 * The same figures split by model.
 *
 * The question this exists for: is routing sending the queries that leave
 * scope to one model in particular? A single blended boundary rate cannot
 * show that, and the routing decision is the one thing here that is cheap to
 * change.
 */
export function assistantByModel(p: Population, range: Range): ModelRow[] {
  const byModel = new Map<string, { turns: number; boundary: number; tokens: number }>()
  for (const e of p.events) {
    if (e.kind !== 'assistant_turn' || !e.model || !withinWindow(e.at, range)) continue
    const row = byModel.get(e.model) ?? { turns: 0, boundary: 0, tokens: 0 }
    row.turns++
    if (e.hitScopeBoundary) row.boundary++
    row.tokens += e.tokenCount ?? 0
    byModel.set(e.model, row)
  }
  return [...byModel.entries()]
    .map(([model, r]) => ({
      model,
      turns: r.turns,
      boundaryPct: r.turns === 0 ? 0 : (r.boundary / r.turns) * 100,
      tokensPerTurn: r.turns === 0 ? 0 : r.tokens / r.turns,
    }))
    .sort((a, b) => b.turns - a.turns)
}

export type SearchTerm = { query: string; count: number; zeroResults: number; medianResults: number }

export function searchTerms(p: Population, range: Range): SearchTerm[] {
  const byQuery = new Map<string, number[]>()
  for (const e of p.events) {
    if (e.kind !== 'search' || !e.query || !withinWindow(e.at, range)) continue
    byQuery.set(e.query, [...(byQuery.get(e.query) ?? []), e.resultCount ?? 0])
  }
  return [...byQuery.entries()]
    .map(([query, counts]) => {
      const sorted = [...counts].sort((a, b) => a - b)
      const mid = Math.floor(sorted.length / 2)
      return {
        query,
        count: counts.length,
        zeroResults: counts.filter((c) => c === 0).length,
        medianResults:
          sorted.length === 0
            ? 0
            : sorted.length % 2 === 0
              ? (sorted[mid - 1] + sorted[mid]) / 2
              : sorted[mid],
      }
    })
    .sort((a, b) => b.count - a.count)
}

/**
 * The same terms ranked by how often they come back empty.
 *
 * Volume alone tells you what is popular; a term searched 40 times that
 * always resolves needs nothing from you. The failure *rate* is what turns
 * this list into a work queue — and a term with a high rate but low volume
 * is still worth seeing, so the two rankings are offered side by side rather
 * than one being folded into the other.
 */
export function searchTermsByFailure(p: Population, range: Range): SearchTerm[] {
  return searchTerms(p, range)
    .filter((t) => t.zeroResults > 0)
    .sort((a, b) => b.zeroResults / b.count - a.zeroResults / a.count || b.count - a.count)
}

/**
 * Searches that returned nothing, ranked by frequency.
 *
 * The highest-value view in the console: it converts demand straight into a
 * content backlog, and it maps onto the hero feature — someone searching
 * "low carb taco bell" and finding nothing is a fast hack waiting to be
 * written.
 */
export function zeroResultSearches(p: Population, range: Range): Slice[] {
  const counts = new Map<string, number>()
  for (const e of p.events) {
    if (e.kind !== 'search' || !e.query || e.resultCount !== 0 || !withinWindow(e.at, range)) continue
    counts.set(e.query, (counts.get(e.query) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

export function zeroResultRate(p: Population, range: Range, back = 0): number {
  const searches = p.events.filter((e) => e.kind === 'search' && withinWindow(e.at, range, back))
  if (searches.length === 0) return 0
  return (searches.filter((e) => e.resultCount === 0).length / searches.length) * 100
}
