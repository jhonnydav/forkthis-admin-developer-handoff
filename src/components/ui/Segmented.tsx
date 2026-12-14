import clsx from 'clsx'
import { SELECTED_CHIP } from '@/theme/stateClasses'
import { SelectedCheck } from './SelectedCheck'
import { Button } from './Button'
import { choiceKeys } from './choiceKeys'

export function Segmented<T extends string>({ value, onChange, options, label, size = 'md', disabled = false, 'aria-describedby': describedBy }: {
  value: T; onChange: (value: T) => void; options: { value: T; label: string; disabled?: boolean }[]; label: string; size?: 'sm' | 'md'; disabled?: boolean; 'aria-describedby'?: string
}) {
  const enabled = options.filter(option => !disabled && !option.disabled).map(option => option.value)
  const tabStop = enabled.includes(value) ? value : enabled[0]
  return <div role="radiogroup" aria-label={label} aria-describedby={describedBy} className="inline-flex flex-wrap rounded-xl border border-border-default bg-background-warm p-1">
    {options.map(option => {
      const active = option.value === value
      return <Button variant="plain" key={option.value} type="button" role="radio" aria-checked={active}
        tabIndex={option.value === tabStop ? 0 : -1} disabled={disabled || option.disabled}
        onKeyDown={event => choiceKeys(event, enabled, option.value, onChange)} onClick={() => onChange(option.value)}
        className={clsx('ui-choice inline-flex items-center gap-1 rounded-lg border px-3.5 py-1 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus', size === 'sm' ? 'min-h-7 text-[12px]' : 'min-h-9 text-[13px]', active ? SELECTED_CHIP : 'border-transparent text-text-secondary hover:text-text-primary')}>
        {active && <SelectedCheck size={12} />}{option.label}
      </Button>
    })}
  </div>
}
