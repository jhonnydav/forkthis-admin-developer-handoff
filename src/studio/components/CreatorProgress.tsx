import { Check } from '@phosphor-icons/react'

type Step = number

export function CreatorProgress({ steps, complete, current, type, onSelect }: {
  steps: readonly string[]
  complete: readonly boolean[]
  current: Step
  type: string
  onSelect: (step: Step) => void
}) {
  return <nav aria-label="Creation progress" className="overflow-hidden rounded-2xl border border-border-default bg-white shadow-[0_8px_30px_rgba(19,31,56,.04)]">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-divider px-4 py-3.5 sm:px-5">
      <h2 className="text-sm font-semibold text-brand-navy">{type} setup</h2>
      <span className="rounded-full bg-background-warm px-2.5 py-1 text-[11px] font-semibold tabular-nums text-text-secondary">Step {current} of {steps.length}</span>
    </div>
    <div aria-hidden="true" className="mx-4 mt-3 h-1 overflow-hidden rounded-full bg-primary-soft sm:hidden">
      <div className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none" style={{ width: `${current / steps.length * 100}%` }} />
    </div>
    <ol className={`grid grid-cols-2 gap-x-2 gap-y-1 p-2 sm:gap-0 sm:p-3 ${steps.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
      {steps.map((name, i) => {
        const active = i + 1 === current
        const done = !active && complete[i]
        return <li key={name} className="relative min-w-0">
          {i < steps.length - 1 && <span aria-hidden="true" className={`absolute left-[calc(50%+1.15rem)] right-[calc(-50%+1.15rem)] top-[1.65rem] hidden h-px sm:block ${complete[i] ? 'bg-border-strong' : 'bg-border-divider'}`} />}
          <button type="button" aria-current={active ? 'step' : undefined} onClick={() => onSelect((i + 1) as Step)}
            className={`relative z-[1] flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-xs font-semibold leading-snug text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:flex-col sm:justify-center sm:gap-2.5 sm:text-center ${active ? 'bg-primary-soft/55 sm:bg-transparent' : 'hover:bg-background-warm sm:hover:bg-background-warm/50'}`}>
            <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full border text-[11px] tabular-nums sm:size-8 ${active ? 'border-primary bg-primary text-on-primary ring-4 ring-primary-soft' : done ? 'border-primary-soft bg-primary-soft text-primary' : 'border-border-default bg-white text-text-secondary'}`}>
              {done ? <Check size={14} weight="bold" /> : String(i + 1).padStart(2, '0')}
            </span>
            <span className={active ? 'font-bold' : 'text-text-secondary'}>{name}</span>
            {done && <span className="sr-only"> completed</span>}
          </button>
        </li>
      })}
    </ol>
  </nav>
}
