import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { Chip } from '@/components/ui'

/**
 * A titled band of an analytics page. Pages used to be one long run of panels;
 * a heading and one line of context per band tells the reader which question
 * the panels below answer.
 */
export function Section({
  id,
  title,
  description,
  actions,
  children,
}: {
  id: string
  title: string
  description?: string
  /** Controls that change what the whole band shows. */
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mb-10 scroll-mt-32">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-border-divider pb-3">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-[20px] font-extrabold tracking-[-0.02em] text-brand-navy">
            {title}
          </h2>
          {description && <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-text-secondary">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

/** A horizontal share bar that sits inside a table cell. */
export function InlineBar({ value, max = 100, tone = 'primary' }: { value: number; max?: number; tone?: 'primary' | 'navy' }) {
  const width = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <span aria-hidden className="block h-1.5 w-full overflow-hidden rounded-full bg-background-warm">
      <span
        className={clsx('block h-full rounded-full', tone === 'navy' ? 'bg-brand-navy' : 'bg-primary')}
        style={{ width: `${width}%` }}
      />
    </span>
  )
}

export type Column<Row> = {
  key: string
  header: string
  /** Numbers read best right-aligned; labels left. */
  align?: 'left' | 'right'
  render: (row: Row) => ReactNode
  /** Hidden below this width, so a wide table drops its least important columns first. */
  hideBelow?: 'sm' | 'md' | 'lg'
}

const HIDE: Record<NonNullable<Column<unknown>['hideBelow']>, string> = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
}

/** A flat, readable table for a ranked list. The first column is the row's label. */
export function MetricTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  empty = 'Nothing to show in this range.',
}: {
  columns: Column<Row>[]
  rows: Row[]
  rowKey: (row: Row) => string
  caption: string
  empty?: string
}) {
  if (rows.length === 0) return <p className="py-6 text-[13px] text-text-secondary">{empty}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border-divider text-[11px] uppercase tracking-wide text-text-tertiary">
            {columns.map((c, i) => (
              <th
                key={c.key}
                scope="col"
                className={clsx('px-2 py-2 font-semibold', i === 0 ? 'pl-0' : '', c.align === 'right' && 'text-right', c.hideBelow && HIDE[c.hideBelow])}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-border-divider last:border-0">
              {columns.map((c, i) =>
                i === 0 ? (
                  <th key={c.key} scope="row" className="py-3 pl-0 pr-2 text-left font-semibold text-text-primary">
                    {c.render(row)}
                  </th>
                ) : (
                  <td key={c.key} className={clsx('px-2 py-3 tabular-nums text-text-primary', c.align === 'right' && 'text-right', c.hideBelow && HIDE[c.hideBelow])}>
                    {c.render(row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A quiet "go deeper" link to a related page, set in a section's header. */
export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 rounded-md text-[13px] font-semibold text-text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
    >
      {children}
      <span aria-hidden>→</span>
    </Link>
  )
}

/** A sticky row that jumps between a page's sections and marks the one in view.
 * Every Analyse page carries one, so moving around any of them works the same way. */
export function SectionNav({ items }: { items: [id: string, label: string][] }) {
  const [current, setCurrent] = useState(items[0][0])
  const key = items.map(([id]) => id).join('|')
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const ids = key.split('|')
    /** The current section is the last one whose top has reached the sticky row. */
    const update = () => {
      let found = ids[0]
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= 150) found = id
      }
      setCurrent(found)
    }
    const observer = new IntersectionObserver(update, { rootMargin: '0px 0px -40% 0px', threshold: [0, 1] })
    for (const id of key.split('|')) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    window.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', update)
    }
  }, [key])

  const jump = (id: string) =>
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })

  return (
    <nav aria-label="On this page" className="sticky top-[4.1rem] z-20 -mx-1 mb-6 overflow-x-auto bg-background-base/95 px-1 py-2 backdrop-blur">
      <div className="flex min-w-max gap-2">
        {items.map(([id, label]) => (
          <Chip key={id} selected={current === id} onClick={() => jump(id)}>
            {label}
          </Chip>
        ))}
      </div>
    </nav>
  )
}
