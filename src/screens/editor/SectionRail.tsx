import { Button } from "@/components/ui/Button"
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { scrollToSection, type SectionDef } from '@/screens/editor/sections'

const STEP_ICONS = {
  basics: AppIcons.task,
  image: AppIcons.media,
  nutrition: AppIcons.contentPerformance,
  recipe: AppIcons.recipe,
  order: AppIcons.hack,
  comparison: AppIcons.contentPerformance,
} as const

/** A controlled step navigator. Only the active section is rendered by the
 * editor, so every button changes the task in the work area instead of
 * scrolling through one long form. */
export function SectionRail({
  sections,
  active,
  missing,
  showDanger,
  softCards = false,
  onChange,
}: {
  sections: SectionDef[]
  active: string
  missing: Set<string>
  showDanger: boolean
  softCards?: boolean
  onChange: (slug: string) => void
}) {
  return (
    <nav aria-label="Recipe steps">
      <ol className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {sections.map((s, index) => {
          const left = s.keys.filter((k) => missing.has(k)).length
          const current = active === s.slug
          const complete = s.keys.length > 0 && left === 0
          const stepIcon = STEP_ICONS[s.slug as keyof typeof STEP_ICONS] ?? AppIcons.task
          return (
            <li key={s.slug}>
              <Button variant="plain"
                type="button"
                aria-current={current ? 'step' : undefined}
                onClick={() => onChange(s.slug)}
                className={clsx(
                  'flex min-h-14 w-full items-center gap-2 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus',
                  softCards ? 'border-0 shadow-raised' : 'border',
                  current
                    ? clsx(!softCards && 'border-primary', 'bg-primary-soft text-primary')
                    : clsx(
                        !softCards && 'border-border-default hover:border-border-strong',
                        'bg-surface-card text-text-secondary hover:bg-background-warm hover:text-text-primary',
                      ),
                )}
              >
                <span
                  aria-hidden
                  className={clsx(
                    'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums',
                    complete
                      ? 'bg-status-approved-fill text-status-approved-text'
                      : current
                        ? 'bg-selected text-on-selected'
                        : 'bg-background-warm text-text-secondary',
                  )}
                >
                  <HugeiconsIcon icon={complete ? AppIcons.done : stepIcon} size={14} strokeWidth={1.8} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">{s.nav}</span>
                  <span className="block text-[11px] font-normal text-text-tertiary">
                    Step {index + 1} · {complete ? 'Complete' : left > 0 ? `${left} to finish` : 'Optional'}
                  </span>
                </span>
                <span className="sr-only">{complete ? ', complete' : left > 0 ? `, ${left} missing` : ', optional'}</span>
              </Button>
            </li>
          )
        })}
      </ol>
      {showDanger && (
        <Button variant="plain"
          type="button"
          onClick={() => scrollToSection('danger')}
          className="mt-2 rounded-lg px-2 py-1 text-[12px] font-semibold text-error-red outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
        >
          Danger zone
        </Button>
      )}
    </nav>
  )
}
