import clsx from 'clsx'
import { ACTIVE_NAV } from '@/theme/stateClasses'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { scrollToSection, sectionId } from '@/screens/editor/sections'
import { useActiveSection } from '@/screens/editor/useActiveSection'
import type { ReviewSectionDef } from '@/screens/review/sections'

/**
 * The review screen's section links (xl and up), in the editor rail's shape.
 * A separate component from `SectionRail` — that rail counts missing
 * validation keys per section, this one shows a short status note — but the
 * in-view highlight is the same hook.
 */
export function ReviewRail({ sections }: { sections: ReviewSectionDef[] }) {
  const [active, setActive] = useActiveSection(sections.map((s) => s.slug))

  return (
    <nav aria-label="Sections" className="hidden xl:block">
      <div className="sticky top-[calc(var(--editor-header-h,64px)+1rem)] flex flex-col gap-0.5">
        {sections.map((s) => {
          const current = active === s.slug
          return (
            <a
              key={s.slug}
              href={`#${sectionId(s.slug)}`}
              aria-current={current ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault()
                scrollToSection(s.slug)
                setActive(s.slug)
              }}
              className={clsx(
                'flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus',
                current ? ACTIVE_NAV : 'text-text-secondary hover:bg-background-warm hover:text-text-primary',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{s.nav}</span>
              {s.note ? (
                <span
                  aria-hidden
                  className={clsx(
                    'shrink-0 text-[11px]',
                    s.attention ? 'font-semibold text-status-review-text' : 'font-light text-text-secondary',
                  )}
                >
                  {s.note}
                </span>
              ) : (
                <HugeiconsIcon icon={AppIcons.done} size={14} strokeWidth={1.8} aria-hidden className="shrink-0 text-positive-ink" />
              )}
              {/* One text node, so the link reads "Nutrition, Macros off". */}
              <span className="sr-only">{`, ${s.note ?? 'nothing to flag'}`}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}
