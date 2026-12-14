import clsx from 'clsx'
import { ACTIVE_NAV } from '@/theme/stateClasses'
import { scrollToSection, sectionId } from '@/screens/editor/sections'
import { useActiveSection } from '@/screens/editor/useActiveSection'
import { SETTINGS_SECTIONS } from '@/screens/settings/SettingsSection'

const SLUGS = SETTINGS_SECTIONS.map((s) => s.slug)

/** Section links (xl and up), highlighted like the editor's rail. A dot marks
 * Publishing rules while its draft differs from what is saved. */
export function SettingsRail({ rulesChanged }: { rulesChanged: boolean }) {
  const [active, setActive] = useActiveSection(SLUGS)

  return (
    <nav aria-label="Settings sections" className="min-w-0">
      <div className="flex flex-wrap gap-1 xl:sticky xl:top-[calc(var(--editor-header-h,64px)+1rem)] xl:flex-col xl:gap-0.5">
        {SETTINGS_SECTIONS.map((s) => {
          const changed = s.slug === 'publishing' && rulesChanged
          return (
            <a
              key={s.slug}
              href={`#${sectionId(s.slug)}`}
              aria-current={active === s.slug ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault()
                scrollToSection(s.slug)
                setActive(s.slug)
              }}
              className={clsx(
                'flex min-h-10 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus xl:min-h-8 xl:px-2',
                active === s.slug ? ACTIVE_NAV : 'text-text-secondary hover:bg-background-warm hover:text-text-primary',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{s.nav}</span>
              {changed && (
                <>
                  <span aria-hidden className="size-1.5 rounded-full bg-status-review-dot" />
                  <span className="sr-only">, unsaved changes</span>
                </>
              )}
            </a>
          )
        })}
      </div>
    </nav>
  )
}
