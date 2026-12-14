import clsx from 'clsx'
import { SELECTED_CHIP } from '@/theme/stateClasses'
import { SelectedCheck } from './SelectedCheck'
import { Button } from './Button'
import { choiceKeys } from './choiceKeys'

export function Tabs<T extends string>({ value, onChange, items, label, disabled = false }: {
  value: T; onChange: (value: T) => void; items: { value: T; label: string; count?: number; disabled?: boolean; panelId?: string; id?: string }[]; label: string; disabled?: boolean
}) {
  const enabled = items.filter(item => !disabled && !item.disabled).map(item => item.value)
  const tabStop = enabled.includes(value) ? value : enabled[0]
  return <div role="tablist" aria-label={label} className="flex flex-wrap gap-1.5">
    {items.map(item => {
      const active = item.value === value
      return <Button variant="plain" key={item.value} type="button" role="tab" id={item.id} aria-controls={item.panelId}
        aria-selected={active} disabled={disabled || item.disabled} tabIndex={item.value === tabStop ? 0 : -1}
        onKeyDown={event => choiceKeys(event, enabled, item.value, onChange)} onClick={() => onChange(item.value)}
        className={clsx('ui-choice flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2', active ? SELECTED_CHIP : 'border-border-default bg-surface-card text-text-secondary hover:text-text-primary')}>
        {active && <SelectedCheck />}{item.label}{item.count !== undefined && <span className={clsx('tabular-nums', active ? 'text-on-selected' : 'text-text-tertiary')}>{item.count}</span>}
      </Button>
    })}
  </div>
}
