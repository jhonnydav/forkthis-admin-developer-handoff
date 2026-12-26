import { Check } from '@/theme/AdminGlyphs'

type Step = number

const compactNames: Record<string, string> = {
  'Fast Food Hack details': 'Details',
  'Recipe details': 'Details',
  'Start your order': 'Order',
  'Compared to the usual': 'Compare',
  'Dish photo': 'Photo',
  'Review & Save': 'Review',
}

export function CreatorProgress({ steps, complete, current, type, onSelect }: {
  steps: readonly string[]
  complete: readonly boolean[]
  current: Step
  type: string
  onSelect: (step: Step) => void
}) {
  const count = steps.length
  return <nav aria-label="Creation progress" className="min-w-0 overflow-hidden rounded-2xl border border-border-default bg-surface-card shadow-[0_6px_22px_rgba(19,31,56,.045)]">
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-2 pt-3 sm:px-5 sm:pt-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-text-secondary">{type} setup</p>
        <p className="mt-0.5 truncate text-base font-bold text-brand-navy sm:text-lg" title={steps[current-1]}>{steps[current-1]}</p>
      </div>
      <span className="ml-auto shrink-0 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold tabular-nums text-accent-ink">Step {current} of {count}</span>
    </div>
    <ol className={`grid gap-1 p-2 min-[450px]:gap-1.5 sm:p-3 ${count===5?'grid-cols-5': 'grid-cols-4'}`}>
      {steps.map((name, i) => {
        const active = i + 1 === current
        const done = !active && complete[i]
        return <li key={name} className="min-w-0">
          <button type="button" aria-current={active ? 'step' : undefined} aria-label={`${name}${done?" completed":""}`} title={name} onClick={() => onSelect(i + 1)}
            className={`ui-action relative flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center text-[10px] font-semibold leading-tight outline-none transition-colors motion-reduce:transition-none min-[450px]:text-xs lg:min-h-12 lg:flex-row lg:gap-2 lg:px-2 lg:text-sm ${active ? 'bg-accent-soft text-brand-navy' : 'text-text-secondary hover:bg-background-warm hover:text-brand-navy'}`}>
            <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold tabular-nums min-[450px]:size-7 sm:text-xs ${active ? 'bg-accent-button text-on-accent-button' : done ? 'bg-brand-navy text-white' : 'bg-background-warm text-text-secondary'}`}>
              {done ? <Check size={14} weight="bold" /> : i+1}
            </span>
            <span className={`max-w-full truncate ${active?'font-bold':''}`}>{compactNames[name] ?? name}</span>
          </button>
        </li>
      })}
    </ol>
  </nav>
}
