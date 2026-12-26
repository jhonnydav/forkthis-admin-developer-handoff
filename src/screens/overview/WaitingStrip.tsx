import { useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { Button, IconButton, buttonClass } from '@/components/ui'

export type Attention = {
  key: string
  count: number
  label: string
  detail: string
  href: string
  cta: string
  icon: keyof typeof AppIcons
  urgent?: boolean
}

const STORE = 'forkthis-admin:overview-dismissed'

type Dismissed = Record<string, number>

const read = (): Dismissed => {
  try {
    return JSON.parse(window.localStorage.getItem(STORE) ?? '{}') as Dismissed
  } catch {
    return {}
  }
}
const write = (value: Dismissed): void => {
  try {
    window.localStorage.setItem(STORE, JSON.stringify(value))
  } catch {
    // Private mode or a full store: the dismissal just lasts for this visit.
  }
}

/**
 * What is waiting for you, as a slim list instead of a row of cards.
 *
 * Each row can be dismissed. A dismissal is remembered against the count at
 * the time, so a row comes back by itself when there is more to do than there
 * was when it was put away.
 */
export function WaitingStrip({ items }: { items: Attention[] }) {
  const [dismissed, setDismissed] = useState<Dismissed>(read)
  const visible = items.filter((a) => dismissed[a.key] !== a.count)
  const hidden = items.length - visible.length

  const dismiss = (a: Attention) => {
    const next = { ...dismissed, [a.key]: a.count }
    setDismissed(next)
    write(next)
  }
  const restore = () => {
    setDismissed({})
    write({})
  }

  if (items.length === 0) return null

  if (visible.length === 0) {
    return (
      <p className="flex items-center justify-center gap-2 rounded-xl border border-border-default bg-surface-card p-3 text-[12px] text-text-secondary">
        {hidden} {hidden === 1 ? 'reminder' : 'reminders'} put away.
        <Button variant="ghost" size="sm" onClick={restore}>
          Show again
        </Button>
      </p>
    )
  }

  return (
    <section aria-label="Waiting for you" className="min-w-0 overflow-hidden rounded-2xl border border-border-default bg-surface-card">
      <header className="flex items-center justify-between gap-2 border-b border-border-divider px-3.5 py-3">
        <h2 className="text-[15px] font-semibold text-brand-navy">Waiting for you <span className="ml-1 rounded-full bg-primary-soft px-1.5 py-0.5 text-[11px] text-primary">{visible.length}</span></h2>
        {hidden > 0 && (
          <Button variant="ghost" size="sm" onClick={restore}>
            {hidden} put away · Show
          </Button>
        )}
      </header>
      <ul className="divide-y divide-border-divider">
        {visible.map((a) => (
          <li key={a.key} className="flex min-w-0 items-center gap-2 px-3.5 py-2.5">
            <span
              aria-hidden
              className={clsx('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', a.urgent ? 'bg-status-review-fill text-status-review-text' : 'bg-background-warm text-brand-navy')}
            >
              <HugeiconsIcon icon={AppIcons[a.icon]} size={15} strokeWidth={1.8} />
            </span>
            <p className="min-w-0 flex-1 text-[12px] leading-snug">
              <span className="font-semibold text-text-primary">
                {a.label}
              </span>
              <span className="mt-0.5 block break-words text-[10px] text-text-secondary">{a.detail}</span>
            </p>
            <Link to={a.href} className={buttonClass({ variant: 'secondary', size: 'sm', className: 'px-2 text-[11px]' })}>
              {a.cta}
            </Link>
            <IconButton label={`Put away: ${a.label}`} variant="ghost" size="sm" className="!size-7 !min-h-7 shrink-0" icon="close" onClick={() => dismiss(a)} />
          </li>
        ))}
      </ul>
    </section>
  )
}
