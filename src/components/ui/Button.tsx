import type { ComponentPropsWithRef, ReactNode } from 'react'
import clsx from 'clsx'
import { twMerge } from 'tailwind-merge'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'plain'
export type ButtonSize = 'sm' | 'md'
const VARIANT: Record<Exclude<ButtonVariant, 'plain'>, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed',
  secondary: 'border border-border-strong bg-surface-card text-primary hover:bg-primary-soft',
  ghost: 'text-text-secondary hover:bg-background-warm hover:text-text-primary',
  danger: 'bg-error-red text-text-on-dark hover:brightness-95',
}
const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-8 gap-1.5 px-2.5 py-1 text-[12px]',
  md: 'min-h-9 gap-2 px-3.5 py-1.5 text-[13px]',
}
export function buttonClass({ variant = 'primary', size = 'md', className }: {
  variant?: ButtonVariant; size?: ButtonSize; className?: string
} = {}): string {
  if (variant === 'plain') return clsx('ui-action', className)
  return twMerge(clsx(
    'ui-action ui-button-' + variant + ' inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-[background-color,filter,transform] duration-150 outline-none active:scale-[0.97] motion-reduce:transform-none',
    'focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
    'disabled:pointer-events-none disabled:opacity-50', VARIANT[variant], SIZE[size], className,
  ))
}
export type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: ButtonVariant; size?: ButtonSize; icon?: IconName; loading?: boolean; loadingLabel?: string
}
export function Button({ variant, size, icon, className, children, type = 'button', loading = false, loadingLabel, disabled, ...rest }: ButtonProps) {
  return <button {...rest} type={type} data-ui="action" data-variant={variant ?? 'primary'}
    className={buttonClass({ variant, size, className })} disabled={disabled || loading} aria-busy={loading || rest['aria-busy'] || undefined}>
    {loading ? <span className="ui-spinner" aria-hidden /> : icon && <HugeiconsIcon icon={AppIcons[icon]} size={size === 'sm' ? 14 : 16} strokeWidth={1.8} aria-hidden />}
    {loading && loadingLabel ? loadingLabel : children}
  </button>
}
export function IconButton({ label, children, ...props }: Omit<ButtonProps, 'aria-label'> & { label: string; children?: ReactNode }) {
  return <Button {...props} aria-label={label} title={props.title ?? label} className={twMerge('ui-icon-button', props.className)}>{children}</Button>
}
