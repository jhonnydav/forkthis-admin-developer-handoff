import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { createElement, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'
export type NoticeTone = 'info' | 'success' | 'warning' | 'error'
const ICON: Record<NoticeTone, IconName> = { info: 'info', success: 'done', warning: 'alert', error: 'alert' }
export function Notice({ tone = 'info', title, children, actions, className, ...props }: Omit<HTMLAttributes<HTMLDivElement>, 'title'> & { tone?: NoticeTone; title?: ReactNode; actions?: ReactNode }) {
  return <div role={tone === 'error' ? 'alert' : 'status'} {...props} data-ui="notice" data-tone={tone} className={clsx('ui-notice', className)}>
    <HugeiconsIcon icon={AppIcons[ICON[tone]]} size={17} aria-hidden /><div className="ui-notice-body">{title && <strong>{title}</strong>}{children}</div>{actions && <div className="ui-state-actions">{actions}</div>}
  </div>
}
export function EmptyState({ title, description, icon = 'search', actions, kind = 'empty', className, headingLevel = 2, ...props }: Omit<HTMLAttributes<HTMLElement>, 'title'> & { title: ReactNode; description?: ReactNode; icon?: IconName; actions?: ReactNode; kind?: 'empty' | 'filtered' | 'success' | 'permission' | 'error'; headingLevel?: 2 | 3 | 4 }) {
  const Heading = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'
  return <section {...props} data-ui="empty-state" data-kind={kind} className={clsx('ui-empty', className)}>
    <span className="ui-empty-icon"><HugeiconsIcon icon={AppIcons[icon]} size={25} aria-hidden /></span>
    <Heading>{title}</Heading>{description && <div className="ui-empty-description">{description}</div>}{actions && <div className="ui-state-actions">{actions}</div>}
  </section>
}
export function Skeleton({ className, ...props }: HTMLMotionProps<'div'>) {
  const reduce = useReducedMotion() ?? true
  return <motion.div {...props} aria-hidden="true" data-ui="skeleton" initial={false}
    animate={reduce ? {opacity:1} : {opacity:[.58,1,.58]}}
    transition={{duration:reduce?0:1.6,ease:'easeInOut',repeat:reduce?0:Infinity}}
    className={clsx('ui-skeleton', className)} />
}
export function LoadingState({ label = 'Loading this section…', children, compact = false }: { label?: string; children?: ReactNode; compact?: boolean }) {
  return <div className={clsx('ui-loading', compact && 'ui-loading-compact')} aria-busy="true" data-ui="loading-state">
    <p role="status">{label}</p><div aria-hidden="true">{children ?? <><Skeleton className="ui-skeleton-title" /><Skeleton className="ui-skeleton-row" /><Skeleton className="ui-skeleton-row" /><Skeleton className="ui-skeleton-row" /></>}</div>
  </div>
}
export function Progress({ label, value, max = 100 }: { label: string; value?: number; max?: number }) {
  const limit = Number.isFinite(max) && max > 0 ? max : 100
  const validValue = value !== undefined && Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : undefined
  return <div className="ui-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={validValue}><span>{label}<span className="font-semibold tabular-nums text-brand-navy">{validValue === undefined ? "Working…" : `${validValue.toLocaleString()} / ${limit.toLocaleString()}`}</span></span></div>
}
/** Inline announcements keep compact counters and messages out of banner layouts. */
export function LiveMessage({ as: Tag = 'p', role = 'status', ...props }: HTMLAttributes<HTMLElement> & { as?: 'div' | 'p' | 'span'; ref?: Ref<HTMLElement> }) {
  return createElement(Tag, { ...props, role, 'data-ui': 'live-message' })
}
