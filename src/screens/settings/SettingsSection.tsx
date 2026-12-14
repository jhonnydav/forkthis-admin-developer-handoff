import type { ReactNode } from 'react'
import { Panel } from '@/components/ui'
import { sectionId } from '@/screens/editor/sections'

export const SETTINGS_SECTIONS = [
  { slug: 'publishing', nav: 'Publishing rules' },
  { slug: 'new-content', nav: 'New content' },
  { slug: 'images', nav: 'Images' },
] as const

export type SettingsSlug = (typeof SETTINGS_SECTIONS)[number]['slug']

/** One titled panel, reachable from the rail and clear of the sticky header
 * when scrolled to. */
export function SettingsSection({
  slug,
  title,
  description,
  children,
}: {
  slug: SettingsSlug
  title: string
  description: string
  children: ReactNode
}) {
  const titleId = `${sectionId(slug)}-title`
  return (
    <Panel
      as="section"
      padding="md"
      id={sectionId(slug)}
      aria-labelledby={titleId}
      className="scroll-mt-[calc(var(--editor-header-h,64px)+1rem)] border-0 shadow-raised"
    >
      <h2 id={titleId} className="text-[15px] font-bold text-brand-navy">
        {title}
      </h2>
      <p className="mb-4 mt-0.5 text-[12px] text-text-tertiary">{description}</p>
      {children}
    </Panel>
  )
}
