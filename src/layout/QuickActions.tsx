import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'

type Entry = { to: string; label: string; icon: IconName }

/** The jobs an editor repeats most, after the two they start from "Create content". */
const ENTRIES: Entry[] = [
  { to: '/images/generate', label: 'Generate images', icon: 'generate' },
  { to: '/media', label: 'Upload an image', icon: 'import' },
  { to: '/content/import', label: 'Bulk import', icon: 'task' },
  { to: '/content/restaurants/new', label: 'Add a restaurant', icon: 'restaurant' },
]

/**
 * Shortcuts pinned to the foot of the rail. They are plain links, always
 * visible: a menu hid exactly the things this list exists to put one click away.
 */
export function QuickActions({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <section aria-label="Quick actions" className="mx-3 mb-3 mt-2 border-t border-border-divider pt-3">
      <h2 className="eyebrow px-3 pb-1">Quick actions</h2>
      <ul className="flex flex-col gap-0.5">
        {ENTRIES.map((e) => (
          <li key={e.to}>
            <Link
              to={e.to}
              onClick={onNavigate}
              className="group flex h-9 items-center gap-3 rounded-full px-3 text-[13px] font-medium text-text-secondary outline-none transition-colors hover:bg-background-warm hover:text-text-primary focus-visible:ring-2 focus-visible:ring-focus"
            >
              <HugeiconsIcon icon={AppIcons[e.icon]} size={17} strokeWidth={1.8} className="text-icon-well-ink" />
              {e.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
