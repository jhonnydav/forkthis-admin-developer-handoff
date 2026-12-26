import { Input } from "@/components/ui/Field"
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { useContentItems } from '@/state/contentStore'
import { KIND_LABEL, KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import { signOut } from '@/state/session'
import { useAdminPreferences } from '@/state/adminPreferences'
import { Button } from '@/components/ui'
import { Breadcrumbs } from '@/layout/Breadcrumbs'
import { NotificationCentre } from '@/layout/NotificationCentre'

/** Demo identity — this build has no accounts, so there is no real name or
 * email to show. Reuses app-web's own placeholder so the two read as one
 * product's demo persona. */
const DEMO_EMAIL = 'alex.morgan@forkthis.app'

const PILL =
  'rounded-full border border-border-default bg-surface-card transition duration-150 hover:border-text-tertiary'

/**
 * Search the catalogue by title and jump to the item. The web app keeps its
 * search in the top bar so it is reachable from every screen; the console now
 * does the same, and unlike a decorative search field it goes somewhere: the
 * item's editor.
 */
export function JumpSearch() {
  const items = useContentItems()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (needle.length < 1) return []
    return items.filter((i) => titleFor(i).toLowerCase().includes(needle)).slice(0, 6)
  }, [items, q])

  const go = (i: number) => {
    const item = results[i]
    if (!item) return
    setQ('')
    setOpen(false)
    navigate(`/content/${KIND_ROUTE[item.kind]}/${item.id}`)
  }

  return (
    <div className="relative min-w-0 flex-1 md:max-w-md">
      <div
        className="ui-field-surface ui-search-surface flex h-10 items-center gap-2.5 border border-border-default bg-surface-card px-4 transition-colors"
      >
        <HugeiconsIcon icon={AppIcons.search} size={16} strokeWidth={1.8} className="shrink-0 text-text-secondary" aria-hidden />
        <Input unstyled
          type="search"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
          aria-label="Find a recipe, fast hack or restaurant"
          placeholder="Find a recipe, fast hack or restaurant"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setActive(0)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(results.length - 1, a + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(0, a - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              go(active)
            } else if (e.key === 'Escape') {
              setQ('')
              setOpen(false)
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-tertiary"
        />
      </div>

      {open && q.trim().length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Matching items"
          className="ui-autocomplete-popup absolute left-0 right-0 top-12 z-40 overflow-hidden border border-border-default bg-surface-card shadow-raised"
        >
          {results.length === 0 ? (
            <li className="px-4 py-3 text-[13px] text-text-secondary">Nothing matches “{q.trim()}”.</li>
          ) : (
            results.map((item, i) => (
              <li
                key={item.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: the input's blur closes the list first.
                onMouseDown={(e) => {
                  e.preventDefault()
                  go(i)
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-[13px] ${i === active ? 'bg-background-warm' : ''}`}
              >
                <span className="min-w-0 truncate font-medium text-text-primary">{titleFor(item)}</span>
                <span className="shrink-0 text-[11px] text-text-secondary">{KIND_LABEL[item.kind]}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

export function AccountMenu() {
  const { displayName } = useAdminPreferences()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <Button variant="plain"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${PILL} flex items-center gap-2 py-1.5 pl-1.5 pr-3 outline-none focus-visible:ring-2 focus-visible:ring-focus`}
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-primary">
          <HugeiconsIcon icon={AppIcons.user} size={16} strokeWidth={1.8} />
        </span>
        <span className="hidden max-w-[8rem] truncate text-[13px] font-medium text-text-primary md:inline">
          {displayName}
        </span>
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-40 w-64 animate-pop rounded-2xl border border-border-default bg-surface-card p-3 shadow-raised"
        >
          <p className="truncate text-[13px] font-bold text-text-primary">{displayName}</p>
          <p className="truncate text-[11px] text-text-secondary">{DEMO_EMAIL}</p>
          <Button variant="secondary" className="mt-3 w-full" icon="signOut" onClick={signOut}>
            Sign out
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * The console's top bar, copied from the web app's: search on the left,
 * notifications and the account pill on the right, sticky over the content
 * column.
 */
export function TopBar() {
  return (
    <header data-admin-global-chrome className="sticky top-0 z-30 hidden border-b border-border-divider bg-background-base/95 backdrop-blur lg:block">
      <div className="flex h-16 items-center gap-3 px-6">
        <Breadcrumbs className="hidden min-w-0 xl:block xl:max-w-[360px]" />
        <div className="ml-auto flex min-w-0 flex-1 justify-end"><JumpSearch /></div>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationCentre />
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}
