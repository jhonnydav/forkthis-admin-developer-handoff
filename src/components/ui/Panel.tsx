import type { HTMLAttributes } from 'react'
import clsx from 'clsx'
import { twMerge } from 'tailwind-merge'

const PAD = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' } as const

/** Shared card surface. */
export function Panel({
  padding = 'md',
  as: Tag = 'div',
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { padding?: keyof typeof PAD; as?: 'div' | 'section' | 'form'; noValidate?: boolean }) {
  return (
    <Tag
      className={twMerge(clsx('rounded-2xl border-0 bg-surface-card shadow-raised', PAD[padding], className))}
      {...rest}
    />
  )
}
