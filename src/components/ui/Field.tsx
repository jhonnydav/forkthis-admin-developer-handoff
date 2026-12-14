import { type ComponentPropsWithRef, type ReactElement, type ReactNode, cloneElement, isValidElement, useEffect, useId, useImperativeHandle, useRef } from 'react'

import clsx from 'clsx'
import { twMerge } from 'tailwind-merge'

export const inputClass = clsx(
  'ui-input w-full rounded-xl border border-border-strong bg-surface-card px-3.5 text-[14px] leading-6 text-text-primary outline-none transition-[border-color,background-color,box-shadow]',
  'placeholder:text-text-tertiary focus:border-focus focus:ring-[3px] focus:ring-focus/15',
  'aria-[invalid=true]:border-error-red disabled:bg-background-warm disabled:text-text-tertiary',
)
type FieldChild = { id?: string; required?: boolean; 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' }
export function Field({ label, hint, error, htmlFor, required, children }: {
  label: ReactNode; hint?: string; error?: string; htmlFor?: string; required?: boolean; children: ReactNode
}) {
  const generatedId = useId()
  const element = isValidElement<FieldChild>(children) ? children : undefined
  const resolvedFor = htmlFor ?? element?.props.id ?? (element ? generatedId : undefined)
  const messageId = resolvedFor ? resolvedFor + '-msg' : undefined
  const message = error || hint
  const overrides: FieldChild = {}
  if (element && element.props.id !== resolvedFor && resolvedFor) overrides.id = resolvedFor
  if (message) overrides['aria-describedby'] = [element?.props['aria-describedby'], messageId].filter(Boolean).join(' ')
  if (error) overrides['aria-invalid'] = true
  if (required !== undefined) overrides.required = required
  return <div className="ui-field" data-state={error ? 'invalid' : undefined} data-required={required || element?.props.required || undefined}>
    <label htmlFor={resolvedFor} className="mb-1.5 block text-[13px] font-semibold text-text-primary">{label}</label>
    {element ? cloneElement(element as ReactElement<FieldChild>, overrides) : children}
    {message && <p id={messageId} className={clsx('mt-1.5 text-[12px] leading-snug', error ? 'font-semibold text-error-red' : 'text-text-secondary')}>{message}</p>}
  </div>
}
type ControlOptions = { invalid?: boolean; unstyled?: boolean }
export function Input({ invalid, unstyled, className, ...rest }: ComponentPropsWithRef<'input'> & ControlOptions) {
  return <input {...rest} data-ui="input" aria-invalid={invalid || rest['aria-invalid'] || undefined} className={unstyled ? className : twMerge(inputClass, 'min-h-11', className)} />
}
export function Textarea({ invalid, unstyled, className, ...rest }: ComponentPropsWithRef<'textarea'> & ControlOptions) {
  return <textarea {...rest} data-ui="textarea" aria-invalid={invalid || rest['aria-invalid'] || undefined} className={unstyled ? className : twMerge(inputClass, 'py-2.5 min-h-24', className)} />
}
export function Select({ invalid, unstyled, className, ...rest }: ComponentPropsWithRef<'select'> & ControlOptions) {
  return <select {...rest} data-ui="select" aria-invalid={invalid || rest['aria-invalid'] || undefined} className={unstyled ? className : twMerge(inputClass, 'min-h-11 pr-10', className)} />
}
export function Checkbox({ indeterminate = false, ref: externalRef, ...props }: Omit<ComponentPropsWithRef<'input'>, 'type'> & { indeterminate?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useImperativeHandle(externalRef, () => ref.current!, [])
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate }, [indeterminate])
  return <Input {...props} ref={ref} type="checkbox" unstyled aria-checked={indeterminate ? 'mixed' : props['aria-checked']} className={twMerge('ui-checkbox', props.className)} />
}
export function Switch({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <label className="ui-switch"><Input unstyled type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} /><span className="ui-switch-track" aria-hidden /><span>{label}</span></label>
}
