import { motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import { Notice } from '@/components/ui'
import { useStorageFailing } from '@/state/storageHealth'
import { Button } from "@/components/ui/Button"
import { Fragment, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
import './adminNavigation.css'
import { Breadcrumbs } from '@/layout/Breadcrumbs'
import { hostedReviewAllowed } from '@/lib/handoffMode'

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
      { to: '/feedback', label: 'Feedback', icon: 'mail' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { to: '/content', label: 'Content', icon: 'contentManagement', badge: 'in_review', also: ['/content', '/review', '/create', '/studio', '/media', '/presets', '/images'] },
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
  const [navCollapsed, setNavCollapsed] = useState(false)
  // The CSS desktop breakpoint and keyboard/AT visibility use the same media query.
  const [desktop, setDesktop] = useState(() => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1024px)').matches)
  const [tip, setTip] = useState<{label:string;left:number;top:number}|null>(null)
  const tooltipProps = (label:string) => ({
    onPointerEnter:(event:React.PointerEvent<HTMLElement>)=>{if(desktop && navCollapsed){const rect=event.currentTarget.getBoundingClientRect();setTip({label,left:rect.right+9,top:rect.top+rect.height/2})}},
    onPointerLeave:()=>setTip(null),
    onFocus:(event:React.FocusEvent<HTMLElement>)=>{if(desktop && navCollapsed){const rect=event.currentTarget.getBoundingClientRect();setTip({label,left:rect.right+9,top:rect.top+rect.height/2})}},
    onBlur:()=>setTip(null),
  })
  const drawer = useRef<HTMLElement>(null)
  const openButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const mobileDialog = !desktop && navOpen
  const location = useLocation()
  const pageTransition = useAnimationControls()
  const reduceMotion = useReducedMotion() ?? true
  useEffect(() => {
    pageTransition.set({opacity: reduceMotion ? 1 : .72})
    if (!reduceMotion) void pageTransition.start({opacity: 1, transition: {duration: .22, ease: 'easeOut'}})
    return () => pageTransition.stop()
  }, [location.pathname, pageTransition, reduceMotion])
  // The creator is embedded in Content and can be opened both from the URL
  // and from its library. Preserve the user's prior rail preference, and
  // collapse (rather than hide) the rail when the creator is mounted.
  const previousRail = useRef<boolean | null>(null)
  const collapsedRef = useRef(navCollapsed)
  useEffect(() => { collapsedRef.current = navCollapsed }, [navCollapsed])
  useEffect(() => {
    const main = document.getElementById('main-content')
    if (!main) return
    const sync = () => {
      const focused = !!main.querySelector('[data-focused-creator="true"]')
      if (focused && previousRail.current === null) {
        previousRail.current = collapsedRef.current
        setNavCollapsed(true)
      } else if (!focused && previousRail.current !== null) {
        setNavCollapsed(previousRail.current)
        previousRail.current = null
      }
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-focused-creator'] })
    return () => observer.disconnect()
  }, [role])
  const storageFailing = useStorageFailing()
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => { setDesktop(query.matches); if(query.matches) setNavOpen(false); setTip(null) }
    update(); query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!mobileDialog) return
    const previous = document.activeElement as HTMLElement | null
    const opener = openButton.current
    closeButton.current?.focus()
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setNavOpen(false); return }
      if (event.key !== 'Tab') return
      const controls = Array.from(drawer.current?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)') ?? []).filter(e => e.getClientRects().length > 0)
      const index = controls.indexOf(document.activeElement as HTMLElement)
      if (controls.length && ((event.shiftKey && index <= 0) || (!event.shiftKey && (index < 0 || index === controls.length-1)))) {
        event.preventDefault(); (event.shiftKey ? controls.at(-1) : controls[0])?.focus()
      }
    }
    document.addEventListener('keydown', keydown)
    return () => { document.removeEventListener('keydown', keydown); if (previous?.isConnected && previous.getClientRects().length) previous.focus(); else if (opener?.isConnected && opener.getClientRects().length) opener.focus() }
  }, [mobileDialog])

  /** Carry the attempted destination across the gate. Without it, a shared
   * link to `/review/:id` opened in a fresh browser signed you in and then
   * dropped you on Overview, with no clue what you had been sent to look
   * at. */
  if (!role) return <Navigate to="/sign-in" replace state={{ from: location }} />

  return (
    <div className="admin-shell flex min-h-screen gap-2.5 bg-background-base lg:p-2.5">
      <a href="#main-content" className="ui-skip-link">Skip to content</a>
      {/* Backdrop for the mobile drawer. Desktop keeps the sidebar in flow. */}
      {mobileDialog && (
        <Button variant="plain"
          type="button"
          aria-label="Dismiss navigation backdrop"
          aria-hidden="true" tabIndex={-1}
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-30 bg-text-primary/40 lg:hidden"
        />
      )}

      {/* Flush, on the ground colour (crisp neutral, 2026-09-14) — supersedes the floating card from Figma node 99:10879; see ADMIN-UI-REFRESH-SPEC §2. */}
      <aside ref={drawer} id="admin-navigation" aria-label="Admin navigation" role={mobileDialog ? 'dialog' : undefined} aria-modal={mobileDialog || undefined}
        inert={!desktop && !navOpen} data-collapsed={desktop && navCollapsed ? 'true' : undefined}
        className={clsx(
          // The web app's rail: a floating white panel, rounded and bordered,
          // inset from the window edge (2026-10-30 — copies app-web's `panel`).
          'admin-navigation flex shrink-0 flex-col overflow-y-auto rounded-2xl border border-border-default bg-surface-card',
          'fixed inset-y-2 left-2 z-40 transition-transform motion-reduce:transition-none',
          'shadow-raised lg:shadow-none',
          'lg:sticky lg:top-2.5 lg:inset-y-auto lg:left-auto lg:h-[calc(100dvh-1.25rem)]',
          navOpen ? 'visible translate-x-0' : 'invisible -translate-x-[110%]',
          'lg:visible lg:translate-x-0 w-[min(var(--admin-sidebar-width),calc(100vw-16px))]',
          navCollapsed && 'lg:w-[68px]',
        )}
      >
        <div className={clsx('flex min-h-[76px] items-center justify-between gap-2 px-4 py-3',navCollapsed && 'lg:justify-center lg:px-0')}>
          <Link to="/" onClick={() => setNavOpen(false)} className={clsx('admin-nav-focus flex items-center rounded-lg',navCollapsed && 'lg:hidden')} aria-label="ForkThis home">
            <BrandLogo height={48} />
          </Link>
          <Button type="button" variant="ghost" className="hidden size-9 shrink-0 rounded-lg p-0 lg:inline-flex" aria-label={navCollapsed ? 'Expand navigation' : 'Collapse navigation'} title={navCollapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!navCollapsed} aria-controls="admin-nav-links" {...tooltipProps(navCollapsed ? 'Expand navigation' : 'Collapse navigation')} onClick={()=>{setNavCollapsed(v=>!v);setTip(null)}}><HugeiconsIcon icon={navCollapsed ? AppIcons.panelOpen : AppIcons.panelClose} size={19} strokeWidth={1.8} aria-hidden /></Button>
          <Button ref={closeButton} type="button" variant="ghost" className="size-9 shrink-0 rounded-lg p-0 lg:hidden" aria-label="Close navigation" aria-controls="admin-navigation" onClick={()=>setNavOpen(false)}><HugeiconsIcon icon={AppIcons.close} size={19} strokeWidth={1.8} aria-hidden /></Button>
        </div>

        <Link
          to="/content?create=1"
          onClick={() => setNavOpen(false)}
          aria-label="Create content" title={navCollapsed ? undefined : "Create content"} {...tooltipProps("Create content")}
          className={clsx("admin-nav-focus group mx-3 mb-5 flex min-h-11 items-center gap-2.5 rounded-xl bg-primary pl-2 pr-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover",navCollapsed && "lg:justify-center lg:px-0")}
        >
          <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-on-primary/15">
            <HugeiconsIcon icon={AppIcons.generate} size={16} strokeWidth={1.9} />
          </span>
          <span className={navCollapsed ? "lg:sr-only" : undefined}>Create content</span>
        </Link>

        <nav id="admin-nav-links" aria-label="Primary navigation" className="flex flex-1 flex-col gap-5 px-3 pb-4">
          {GROUPS.map((group) => {
            return (
              <div key={group.label} className="flex flex-col gap-1">
                <span className={clsx("px-3 pb-1 text-[11px] font-semibold text-text-tertiary",navCollapsed && "lg:sr-only")}>
                  {group.label}
                </span>
                {group.items.filter((d) => !d.adminOnly || role === 'admin').map((d) => (
                  <Fragment key={d.to}>
                  <Link
                    to={d.to}
                    aria-label={d.label} title={navCollapsed ? undefined : d.label} {...tooltipProps(d.label)}
                    aria-description={d.badge === 'in_review' && awaitingReview > 0 ? `${awaitingReview} waiting for review` : undefined}
                    aria-current={isActiveDest(d, location.pathname) ? 'page' : undefined}
                    data-active={isActiveDest(d, location.pathname)}
                    /* Closed by the click that navigates, not by an effect
                       watching the location — leaving the drawer open over
                       the page you just asked for is the classic mobile-nav
                       mistake, and an effect is the wrong tool for it. */
                    onClick={() => setNavOpen(false)}
                    className={clsx(
                      'admin-nav-focus group relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] transition-colors',
                      navCollapsed && 'lg:justify-center lg:px-0',
                      isActiveDest(d, location.pathname)
                        ? // Orange icon, dark-orange label, no plate or bar —
                          // as the web app's rail (2026-10-30).
                          'font-semibold text-accent-ink hover:bg-accent-soft'
                        : 'font-medium text-text-secondary hover:bg-background-warm hover:text-text-primary',
                    )}
                  >
                    <HugeiconsIcon
                      icon={AppIcons[d.icon]}
                      size={19}
                      strokeWidth={1.8}
                      aria-hidden className="shrink-0 group-data-[active=true]:text-accent"
                    />
                    <span className={clsx("flex-1",navCollapsed && "lg:sr-only")}>{d.label}</span>
                    {d.badge === 'in_review' && awaitingReview > 0 && (
                      <span aria-hidden className={navCollapsed ? "lg:absolute lg:right-0 lg:top-0 lg:scale-75 lg:origin-top-right" : undefined}><Badge variant="count">{awaitingReview}</Badge></span>
                    )}
                  </Link>
                  {d.children && isActiveDest(d, location.pathname) && (
                    <ul aria-label={`${d.label} sections`} className={clsx("ml-[21px] mb-1 flex flex-col gap-0.5 border-l border-border-default pl-2",navCollapsed && "lg:hidden")}>
                      {d.children.map((child) => {
                        const here = location.pathname === child.to || location.pathname.startsWith(`${child.to}/`)
                        return <li key={child.to}>
                          <Link
                            to={child.to}
                            aria-current={here ? 'page' : undefined}
                            onClick={() => setNavOpen(false)}
                            className={clsx(
                              'admin-nav-focus flex h-8 items-center rounded-lg px-3 text-[12.5px] transition-colors',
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

      </aside>
      {desktop && navCollapsed && tip && createPortal(<div aria-hidden="true" className="admin-nav-tooltip" style={{left:tip.left,top:tip.top}}>{tip.label}</div>,document.body)}

      <div inert={mobileDialog} className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header — the only way to reach navigation below lg, and it
            carries the same search, notifications and account as the top bar. */}
        <div data-admin-global-chrome className="flex flex-col gap-2 border-b border-border-divider bg-surface-card px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2">
            <Button variant="plain"
              type="button"
              ref={openButton} onClick={() => setNavOpen(true)}
              aria-controls="admin-navigation" aria-label="Open navigation"
              aria-expanded={navOpen}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border-default text-text-primary"
            >
              <HugeiconsIcon icon={AppIcons.panelOpen} size={19} strokeWidth={1.8} aria-hidden />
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
          {hostedReviewAllowed() && <p data-hosted-review-note className="mb-3 rounded-xl border border-border-divider bg-surface-card px-3 py-2 text-xs text-text-secondary" role="note">Design review · sample data · changes stay in this browser. No production service is connected.</p>}
          {storageFailing && (
            <Notice tone="error" title="Changes are not being saved" className="mb-4">
              This browser's storage is full or blocked. Keep this tab open: your work is only held here.
            </Notice>
          )}
          <motion.div initial={false} animate={pageTransition} className="min-w-0"><Outlet /></motion.div>
        </main>
      </div>
    </div>
  )
}
