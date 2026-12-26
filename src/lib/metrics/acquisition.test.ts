import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { pageViews } from '@/data/pages'
import { acquisitionRows, contentBySource, contentReach, firstVisits, sourceSeries, utmOf } from '@/lib/metrics/acquisition'
import { bounceRate, depthSlices, journeysOf, mostActivePeople, pageFlow, topPaths, visitFunnel } from '@/lib/metrics/journeys'
import { staysIn } from '@/lib/metrics/pages'
import { preset, withinWindow } from '@/lib/metrics/window'
import { activeBreakdown } from '@/lib/metrics/traffic'
import { entryPoints } from '@/lib/metrics/engagement'
import { filterPopulation, EMPTY_FILTERS } from '@/lib/metrics/filter'

const range = preset(90)

describe('acquisition', () => {
  it('gives the same person the same UTM values every time', () => {
    expect(utmOf('u_1', 'tiktok')).toEqual(utmOf('u_1', 'tiktok'))
    expect(utmOf('u_1', 'search')).toMatchObject({ source: 'google', medium: 'organic' })
  })

  it('splits all visits across sources with shares that total 100%', () => {
    const rows = acquisitionRows(population, pageViews, range, 'source')
    expect(rows.reduce((n, r) => n + r.sessionShare, 0)).toBeCloseTo(100, 5)
    expect(rows.map((r) => r.sessions)).toEqual([...rows.map((r) => r.sessions)].sort((a, b) => b - a))
  })

  it('credits each new person to one source', () => {
    const first = firstVisits(population)
    const rows = acquisitionRows(population, pageViews, range, 'campaign')
    const credited = rows.reduce((n, r) => n + r.newPeople, 0)
    expect(credited).toBeLessThanOrEqual(first.size)
  })

  it('partitions filtered active people and source visits against the recorded fixture', () => {
    const view = filterPopulation(population, {...EMPTY_FILTERS, range, platform:'ios', entryPoint:'tiktok'})
    const visits = view.sessions.filter(session=>withinWindow(session.startedAt, range))
    const ids = new Set(visits.map(v=>v.userId))
    const fresh = view.users.filter(person=>ids.has(person.id)&&withinWindow(`${person.signupDate}T00:00:00.000Z`,range)).length
    const breakdown = activeBreakdown(view,range)
    expect(breakdown.active).toBe(ids.size)
    expect(breakdown.newlyJoined).toBe(fresh)
    expect(breakdown.returning).toBe(ids.size-fresh)
    expect(breakdown.devices.reduce((s,row)=>s+row.value,0)).toBe(ids.size)
    expect(breakdown.countries.reduce((s,row)=>s+row.value,0)).toBe(ids.size)
    expect(entryPoints(view,range)).toEqual(visits.length?[{label:'TikTok',value:visits.length}]:[])
    expect(activeBreakdown({...view,sessions:[]},range)).toMatchObject({active:0,newlyJoined:0,returning:0,devices:[],countries:[]})
  })

  it('draws one line per top source', () => {
    const lines = sourceSeries(population, range)
    expect(lines.length).toBeLessThanOrEqual(4)
    for (const line of lines) expect(line.points.length).toBe(90)
  })

  it('never reports a saved share above the opened share', () => {
    for (const r of contentReach(population, range)) expect(r.savers).toBeLessThanOrEqual(r.viewers)
    for (const r of contentBySource(population, range)) expect(r.saved).toBeLessThanOrEqual(r.opened)
  })
})

describe('journeys', () => {
  const stays = staysIn(population, pageViews, range)
  const js = journeysOf(stays)

  it('builds one journey per visit with the page order kept', () => {
    expect(js.length).toBeGreaterThan(0)
    for (const j of js) expect(j.pages.length).toBe(j.spent.length)
  })

  it('has a funnel that only shrinks', () => {
    const f = visitFunnel(population, js)
    for (let i = 1; i < f.length; i++) expect(f[i].reached).toBeLessThanOrEqual(f[i - 1].reached)
    expect(f[0].reached).toBe(js.length)
  })

  it('counts recipe/hack activity only and keeps exact previous-stage denominators', () => {
    const browsing = js.find(j=>j.pages.includes('hackthis')||j.pages.includes('cookthis'))!
    const events = [
      {id:'r',kind:'view' as const,contentId:'content_restaurant_demo',sessionId:browsing.sessionId,userId:browsing.userId,at:browsing.at},
      {id:'s',kind:'save' as const,contentId:'content_recipe_demo',sessionId:browsing.sessionId,userId:browsing.userId,at:browsing.at},
    ]
    const withoutDishView=visitFunnel({...population,events},[browsing])
    expect(withoutDishView.map(row=>row.reached)).toEqual([1,1,0,0])
    expect(withoutDishView.map(row=>row.dropOffPct)).toEqual([null,0,100,null])
    const withDishView=visitFunnel({...population,events:[...events,{...events[0],id:'v',contentId:'content_hack_demo'}]},[browsing])
    expect(withDishView.map(row=>row.reachedPct)).toEqual([100,100,100,100])
  })

  it('reports entry shares that total 100% and sensible exits', () => {
    const flow = pageFlow(js)
    expect(flow.reduce((n, r) => n + r.entryPct, 0)).toBeCloseTo(100, 5)
    for (const r of flow) expect(r.exitPct).toBeLessThanOrEqual(100)
  })

  it('counts every visit once in depth, paths and bounce', () => {
    expect(depthSlices(js).reduce((n, s) => n + s.value, 0)).toBe(js.length)
    expect(topPaths(js, 3, 1000).reduce((n, p) => n + p.visits, 0)).toBe(js.length)
    const bounce = bounceRate(js)
    expect(bounce).not.toBeNull()
    expect(bounce ?? 0).toBeGreaterThanOrEqual(0)
  })

  it('lists the most active people, busiest first', () => {
    const people = mostActivePeople(population, stays, range)
    expect(people.map((p) => p.visits)).toEqual([...people.map((p) => p.visits)].sort((a, b) => b - a))
  })

  it('returns nothing for no visits', () => {
    expect(bounceRate([])).toBeNull()
    expect(visitFunnel(population, [])[0].reached).toBe(0)
  })
})
