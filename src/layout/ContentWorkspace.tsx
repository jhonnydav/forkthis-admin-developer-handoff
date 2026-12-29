import { NavLink, Outlet } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { Badge } from '@/components/ui'
import { AppIcons } from '@/theme/icons'
import { useContentItems } from '@/state/contentStore'

/** Content creation and review share a single navigation home. Keep the
 * established review URLs (including item links) so bookmarks, notifications,
 * and the creation handoff continue to open the existing workflow. */
export function ContentWorkspace() {
  const waiting=useContentItems().filter(item=>item.status==='in_review').length
  const linkClass=({isActive}:{isActive:boolean})=>'ui-action inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors motion-reduce:transition-none '+(isActive?'bg-surface-card text-brand-navy shadow-sm':'text-text-secondary hover:bg-surface-card/70 hover:text-brand-navy')
  return <>
    <nav data-content-workspace-tabs aria-label="Content workspace" className="mb-3 flex min-w-0 flex-wrap items-center gap-1">
      <div className="inline-flex max-w-full items-center gap-1 rounded-2xl border border-border-default bg-background-warm p-1">
        <NavLink to="/content" end className={linkClass}><HugeiconsIcon icon={AppIcons.contentManagement} size={17} strokeWidth={1.8} aria-hidden/> Content library</NavLink>
        <NavLink to="/review" className={linkClass} aria-label={waiting? `Review queue, ${waiting} waiting`:'Review queue'}><HugeiconsIcon icon={AppIcons.reviewQueue} size={17} strokeWidth={1.8} aria-hidden/> Review {waiting>0&&<Badge variant="count">{waiting}</Badge>}</NavLink>
      </div>
    </nav>
    <Outlet />
  </>
}
