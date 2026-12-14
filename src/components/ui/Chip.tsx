import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'
import { SELECTED_CHIP } from '@/theme/stateClasses'
import { SelectedCheck } from './SelectedCheck'
import { Button } from './Button'

export function Chip({
  selected = false,
  onClick,
  icon,
  count,
  title,
  radio = false,
  children,
  disabled = false,
}: {
  selected?: boolean
  disabled?: boolean
  onClick?: () => void
  icon?: IconName
  count?: number
  title?: string
  /** One choice inside a `role="radiogroup"`: announced as a radio with
   * `aria-checked` instead of a toggle with `aria-pressed`. */
  radio?: boolean
  children: React.ReactNode
}) {
  const className = clsx(
    'ui-choice inline-flex items-center gap-1.5 rounded-full border font-semibold transition-[color,background-color,border-color,transform]',
    onClick ? 'h-9 px-3.5 text-[13px]' : 'h-7 px-2.5 text-[12px]',
    selected
      ? SELECTED_CHIP
      : 'border-border-strong bg-surface-card text-text-secondary',
    onClick && !selected && 'hover:border-text-tertiary hover:text-text-primary',
    onClick && 'active:scale-95',
    onClick && 'outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
  )
  const inner = (
    <>
      {selected && <SelectedCheck />}
      {icon && <HugeiconsIcon icon={AppIcons[icon]} size={13} strokeWidth={1.8} />}
      {children}
      {count !== undefined && (
        <span className={clsx('tabular-nums', selected ? 'text-on-selected' : 'text-text-tertiary')}>{count}</span>
      )}
    </>
  )
  return onClick ? (
    <Button variant="plain" disabled={disabled}
      type="button"
      onClick={onClick}
      role={radio ? 'radio' : undefined}
      aria-checked={radio ? selected : undefined}
      aria-pressed={radio ? undefined : selected}
      title={title}
      className={className}
    >
      {inner}
    </Button>
  ) : (
    <span title={title} className={className} data-selected={selected || undefined}>
      {inner}
    </span>
  )
}
