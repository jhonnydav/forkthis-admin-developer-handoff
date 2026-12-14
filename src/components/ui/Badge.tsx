import clsx from 'clsx'

const VARIANT = {
  neutral: 'h-6 rounded-full bg-background-warm px-2 text-[12px] font-semibold text-text-secondary',
  count: 'h-5 min-w-5 justify-center rounded-full bg-background-warm px-1.5 text-[11px] font-bold tabular-nums text-text-primary',
  source: 'h-6 rounded-md border border-border-default bg-surface-card px-1.5 text-[11px] font-bold uppercase tracking-wide text-text-secondary',
} as const

export function Badge({ variant = 'neutral', children }: { variant?: keyof typeof VARIANT; children: React.ReactNode }) {
  return <span className={clsx('inline-flex items-center', VARIANT[variant])}>{children}</span>
}
