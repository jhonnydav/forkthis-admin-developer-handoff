import { Link } from 'react-router-dom'
import { Panel } from '@/components/ui'
import { fmtCount, fmtPct } from '@/components/chart/primitives'
import type { contentLeaders, largestVisitDrop } from '@/lib/metrics/analyticsHighlights'
import { KIND_ROUTE } from '@/lib/contentDisplay'

export function DemoAnalytics() {
  return <p className="mt-4 border-t border-border-divider pt-3 text-xs leading-relaxed text-text-secondary" role="note">Analytics use demonstration records, not live activity.</p>
}

export function VisitDropCard({ drop }: { drop: ReturnType<typeof largestVisitDrop> }) {
  return <Panel as="section" aria-label="Biggest drop-off" padding="md" className="h-full min-w-0">
    <h3 className="text-xs font-semibold text-text-secondary">Biggest drop-off</h3>
    {drop ? <>
      <p className="mt-1 text-2xl font-bold tabular-nums text-brand-navy">{fmtPct(drop.pct, 0)}</p>
      <p className="mt-1 break-words text-sm font-semibold text-brand-navy">Before: {drop.to}</p>
      <p className="mt-1 text-xs text-text-secondary">{fmtCount(drop.lost)} of {fmtCount(drop.eligible)} visits reaching “{drop.from}” did not continue.</p>
    </> : <p className="mt-2 text-sm text-text-secondary">No comparable drop-off in this period.</p>}
  </Panel>
}

export function ContentLeaders({ data }: { data: ReturnType<typeof contentLeaders> }) {
  const cards = [
    { label: 'Most opened recipe', name: data.recipe?.title, views: data.recipe?.views, href: data.recipe ? `/content/${KIND_ROUTE.recipe}/${data.recipe.id}` : undefined },
    { label: 'Most opened fast hack', name: data.hack?.title, views: data.hack?.views, href: data.hack ? `/content/${KIND_ROUTE.hack}/${data.hack.id}` : undefined },
    { label: 'Top restaurant by hack opens', name: data.restaurant?.name, views: data.restaurant?.views },
  ]
  return <div className="grid gap-3 sm:grid-cols-3">
    {cards.map(card => <Panel key={card.label} padding="md" className="h-full min-w-0">
      <h3 className="text-xs font-semibold text-text-secondary">{card.label}</h3>
      {card.name ? <>
        <p className="mt-2 break-words text-base font-bold leading-tight text-brand-navy">
          {card.href ? <Link to={card.href} className="underline-offset-2 hover:underline focus-visible:underline">{card.name}</Link> : card.name}
        </p>
        <p className="mt-2 text-xs tabular-nums text-text-secondary">{fmtCount(card.views ?? 0)} {card.href ? 'opens' : 'opens of its fast hacks'}</p>
      </> : <p className="mt-2 text-sm text-text-secondary">No opens in this period.</p>}
    </Panel>)}
  </div>
}
