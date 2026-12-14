import { Link, useLocation } from 'react-router-dom'
import { crumbsFor } from '@/lib/breadcrumbs'

/** Where you are, one level up and the page itself. Quiet by design: it
 * orients, the page title below it is what you read. */
export function Breadcrumbs({ className = '' }: { className?: string }) {
  const crumbs = crumbsFor(useLocation().pathname)
  return <nav aria-label="Breadcrumb" className={className}>
    <ol className="flex min-w-0 items-center gap-1.5 text-[12px] text-text-secondary">
      {crumbs.map((crumb, index) => {
        const last = index === crumbs.length - 1
        return <li key={crumb.label + index} className="flex min-w-0 items-center gap-1.5">
          {index > 0 && <span aria-hidden className="text-text-tertiary">/</span>}
          {crumb.to && !last
            ? <Link to={crumb.to} className="truncate rounded-sm outline-none hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-focus">{crumb.label}</Link>
            : <span aria-current={last ? 'page' : undefined} className={last ? 'truncate font-semibold text-text-primary' : 'truncate'}>{crumb.label}</span>}
        </li>
      })}
    </ol>
  </nav>
}
