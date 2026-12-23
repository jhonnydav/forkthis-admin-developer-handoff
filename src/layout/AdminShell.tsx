import { Notice } from '@/components/ui'
import { useStorageFailing } from '@/state/storageHealth'
import { Button } from "@/components/ui/Button"
import { Fragment, useState } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import clsx from 'clsx'
import { AppIcons } from '@/theme/icons'
import { useRole } from '@/state/session'
import { Badge } from '@/components/ui'
import { useContentItems } from '@/state/contentStore'
import { BrandLogo } from '@/components/BrandLogo'
import { AccountMenu, JumpSearch, TopBar } from '@/layout/TopBar'
import { NotificationCentre } from '@/layout/NotificationCentre'
import { QuickActions } from '@/layout/QuickActions'
import { Breadcrumbs } from '@/layout/Breadcrumbs'

type Destination = {
  to: string
  label: string
  icon: keyof typeof AppIcons
  /** Live count shown beside the label — currently only the review backlog,
   * which is the one number worth seeing without opening the page. */
  badge?: 'in_review'
  /** Other path prefixes that also light this item — Studio owns the media
   * library and the image queue, which keep their own URLs. */
  also?: string[]
  /** Hidden from editors — the screen is admin-only (FR-45). */
  adminOnly?: true
  /** Shown under the item while you are inside its area, so related pages are one click away. */
  children?: { to: string; label: string }[]
}

/**
 * Grouped, because eight flat destinations gave no clue which ones are
 * things you *read* and which are things you *do* — and those are different
 * modes of work. Reading happens occasionally and in order; the queue is
 * opened every day. The group labels make that split visible without adding
 * a level of navigation to click through.
 */
type Group = { label: string; items: Destination[] }

const GROUPS: Group[] = [
  {
    label: 'Analyse',
    items: [
      { to: '/', label: 'Overview', icon: 'overview' },
      { to: '/users', label: 'People', icon: 'usersGrowth' },
      { to: '/performance', label: 'Content analytics', icon: 'contentPerformance' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { to: '/content', label: 'Content', icon: 'contentManagement', also: ['/content', '/create', '/studio', '/media', '/presets', '/images'] },
      { to: '/review', label: 'Review', icon: 'reviewQueue', badge: 'in_review' },
      { to: '/feedback', label: 'Feedback', icon: 'mail' },
      { to: '/support', label: 'Support', icon: 'support' },
      { to: '/settings', label: 'Settings', icon: 'settings', adminOnly: true },
    ],
  },
]

/** Exact match for the home item; prefix match for the rest, plus any other
 * prefixes the destination owns. */
function isActiveDest(d: Destination, path: string): boolean {
  if (d.to === '/') return path === '/'
  return [d.to, ...(d.also ?? [])].some((p) => path === p || path.startsWith(`${p}/`))
}

export function AdminShell() {
  const role = useRole()
  const items = useContentItems()
  /** The review backlog is the one count worth carrying in the nav: it is
   * work waiting on a person, and it changes while you are elsewhere. */
  const awaitingReview = items.filter((i) => i.status === 'in_review').length
  const [navOpen, setNavOpen] = useState(false)
  const location = useLocation()
  const storageFailing = useStorageFailing()

  /** Carry the attempted destination across the gate. Without it, a shared
   * link to `/review/:id` opened in a fresh browser signed you in and then
   * dropped you on Overview, with no clue what you had been sent to look
   * at. */
  if (!role) return <Navigate to="/sign-in" replace state={{ from: location }} />

  return (
    <div className="flex min-h-screen gap-2.5 bg-background-base lg:p-2.5">
      <a href="#main-content" className="ui-skip-link">Skip to content</a>
      {/* Backdrop for the mobile drawer. Desktop keeps the sidebar in flow. */}
      {navOpen && (
        <Button variant="plain"
          type="button"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-30 bg-text-primary/40 lg:hidden"
        />
      )}

      {/* Flush, on the ground colour (crisp neutral, 2026-09-14) — supersedes the floating card from Figma node 99:10879; see ADMIN-UI-REFRESH-SPEC §2. */}
      <aside
        className={clsx(
          // The web app's rail: a floating white panel, rounded and bordered,
          // inset from the window edge (2026-10-30 — copies app-web's `panel`).
          'flex shrink-0 flex-col overflow-y-auto rounded-2xl border border-border-default bg-surface-card',
          'fixed inset-y-2 left-2 z-40 transition-transform',
          'shadow-raised lg:shadow-none',
          'lg:sticky lg:top-2.5 lg:inset-y-auto lg:left-auto lg:h-[calc(100dvh-1.25rem)]',
          navOpen ? 'translate-x-0' : '-translate-x-[110%]',
          'lg:translate-x-0',
        )}
        style={{ width: 'var(--admin-sidebar-width)' }}
      >
        <Link
          to="/"
          onClick={() => setNavOpen(false)}
          className="mb-1 flex items-center px-5 pb-2 pt-4 outline-none focus-visible:ring-2 focus-visible:ring-focus lg:px-4"
          aria-label="ForkThis home"
        >
          <BrandLogo />
        </Link>

        <Link
          to="/content"
          onClick={() => setNavOpen(false)}
          className="group mx-3 mb-5 flex min-h-11 items-center gap-2.5 rounded-xl bg-primary pl-2 pr-4 text-sm font-semibold text-on-primary outline-none transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
        >
          <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-on-primary/15">
            <HugeiconsIcon icon={AppIcons.generate} size={16} strokeWidth={1.9} />
          </span>
          Create content
        </Link>

        <nav className="flex flex-1 flex-col gap-4 px-3 pb-3">
          {GROUPS.map((group) => {
            return (
              <div key={group.label} className="flex flex-col gap-0.5">
                <span className="eyebrow px-3 pb-1">
                  {group.label}
                </span>
                {group.items.filter((d) => !d.adminOnly || role === 'admin').map((d) => (
                  <Fragment key={d.to}>
                  <Link
                    to={d.to}
                    aria-current={isActiveDest(d, location.pathname) ? 'page' : undefined}
                    data-active={isActiveDest(d, location.pathname)}
                    /* Closed by the click that navigates, not by an effect
                       watching the location — leaving the drawer open over
                       the page you just asked for is the classic mobile-nav
                       mistake, and an effect is the wrong tool for it. */
                    onClick={() => setNavOpen(false)}
                    className={clsx(
                      'group relative flex h-10 items-center gap-3 rounded-full px-3 text-[13px] outline-none transition-[background-color,color,transform] focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98]',
                      isActiveDest(d, location.pathname)
                        ? // Orange icon, dark-orange label, no plate or bar —
                          // as the web app's rail (2026-10-30).
                          'font-semibold text-accent-ink'
                        : 'font-medium text-text-secondary hover:bg-background-warm hover:text-text-primary',
                    )}
                  >
                    <HugeiconsIcon
                      icon={AppIcons[d.icon]}
                      size={19}
                      strokeWidth={1.8}
                      className="transition-transform duration-200 group-hover:translate-x-0.5 group-data-[active=true]:text-accent"
                    />
                    <span className="flex-1">{d.label}</span>
                    {d.badge === 'in_review' && awaitingReview > 0 && (
                      <Badge variant="count">{awaitingReview}</Badge>
                    )}
                  </Link>
                  {d.children && isActiveDest(d, location.pathname) && (
                    <ul aria-label={`${d.label} sections`} className="ml-[21px] mb-1 flex flex-col gap-0.5 border-l border-border-default pl-2">
                      {d.children.map((child) => {
                        const here = location.pathname === child.to || location.pathname.startsWith(`${child.to}/`)
                        return <li key={child.to}>
                          <Link
                            to={child.to}
                            aria-current={here ? 'page' : undefined}
                            onClick={() => setNavOpen(false)}
                            className={clsx(
                              'flex h-8 items-center rounded-full px-3 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus',
                              here ? 'font-semibold text-text-primary' : 'font-medium text-text-secondary hover:bg-background-warm hover:text-text-primary',
                            )}
                          >{child.label}</Link>
                        </li>
                      })}
                    </ul>
                  )}
                  </Fragment>
                ))}
              </div>
            )
          })}
        </nav>

        <QuickActions onNavigate={() => setNavOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header — the only way to reach navigation below lg, and it
            carries the same search, notifications and account as the top bar. */}
        <div className="flex flex-col gap-2 border-b border-border-divider bg-surface-card px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2">
            <Button variant="plain"
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
              aria-expanded={navOpen}
              className="rounded-lg border border-border-default px-2.5 py-1.5 text-[13px] font-semibold text-text-primary"
            >
              ☰
            </Button>
            <BrandLogo height={36} />
            <Badge variant="neutral">
              <span className="capitalize">{role}</span>
            </Badge>
            <div className="ml-auto flex items-center gap-2">
              <NotificationCentre />
              <AccountMenu />
            </div>
          </div>
          <div className="flex"><JumpSearch /></div>
        </div>

        <Breadcrumbs className="border-b border-border-divider bg-surface-card px-4 py-2 lg:hidden" />

        <TopBar />

        {/* min-w-0 lets wide tables scroll inside the main column rather than
            stretching the whole page into a horizontal scroll (each table sits
            in its own overflow-x-auto panel).

            No overflow-y here: the window is the one scroll container. An
            overflow-y-auto <main> without a fixed height became every sticky
            element's scrolling ancestor while the window did the scrolling, so
            nothing inside a screen could stick. */}
        <main id="main-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1680px] flex-1 px-4 py-6 lg:px-6">
          {storageFailing && (
            <Notice tone="error" title="Changes are not being saved" className="mb-4">
              This browser's storage is full or blocked. Keep this tab open: your work is only held here.
            </Notice>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
