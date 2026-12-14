import { Input } from "@/components/ui/Field"
import { createContext, useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import type { ContentItem } from '@/models/content'
import { KIND_NOUN, type FieldState } from '@/screens/editor/sections'
import { titleFor } from '@/lib/contentDisplay'
import { Button, Panel } from '@/components/ui'

/** What the section headers need to know without every caller threading it:
 * which fields are missing, and the order the sections run in. */
export const EditorProgress = createContext<{ fs: FieldState; order: string[] } | null>(null)
export const useEditorProgress = () => useContext(EditorProgress)

/**
 * How ready this item is to leave draft, always on screen.
 *
 * The header already says "7 left to publish" and lists them in a menu; a
 * number you have to open is easy to forget. This sits under the preview, so
 * the thing you are building and what it still lacks are side by side, and
 * each missing field is a button that takes you to it.
 */
export function ReadinessPanel({
  total,
  missing,
  softCard = false,
  onJump,
}: {
  total: number
  missing: { key: string; label: string }[]
  softCard?: boolean
  onJump: (key: string) => void
}) {
  const done = Math.max(0, total - missing.length)
  const pct = total === 0 ? 100 : (done / total) * 100
  const R = 18
  const C = 2 * Math.PI * R
  return (
    <Panel as="section" padding="md" aria-label="Ready to submit" className={softCard ? 'border-0 shadow-raised' : undefined}>
      <div className="flex items-center gap-3">
        <div
          role="meter"
          aria-label="Fields ready"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="relative size-11 shrink-0"
        >
          <svg viewBox="0 0 44 44" className="size-11 -rotate-90" aria-hidden>
            <circle cx="22" cy="22" r={R} fill="none" stroke="var(--color-border-divider)" strokeWidth="4" />
            <circle
              cx="22"
              cy="22"
              r={R}
              fill="none"
              stroke="var(--color-status-approved-dot)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${C} ${C}`}
              strokeDashoffset={C * (1 - pct / 100)}
              className="transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums text-text-primary">
            {done}/{total}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-text-primary">
            {missing.length === 0 ? 'Ready to submit' : `${missing.length} left before it can be published`}
          </p>
          <p className="text-[12px] text-text-secondary">
            {missing.length === 0 ? 'Every required field is filled in.' : 'Select one to jump to it.'}
          </p>
        </div>
      </div>
      {missing.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {missing.map((m) => (
            <li key={m.key}>
              <Button variant="plain"
                type="button"
                onClick={() => onJump(m.key)}
                className="rounded-full border border-border-strong bg-surface-card px-2.5 py-1 text-[12px] font-medium text-text-primary outline-none transition-[background-color,transform] hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus active:scale-95"
              >
                {m.label}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** Image generation for this item, one click away from the editor. */
export function ImageShortcut({ item, isNew, softCard = false }: { item: ContentItem; isNew: boolean; softCard?: boolean }) {
  const noun = KIND_NOUN[item.kind]
  return (
    <Panel as="section" padding="md" aria-label="Image studio" className={softCard ? 'border-0 shadow-raised' : undefined}>
      <p className="text-[14px] font-bold text-text-primary">Need a picture?</p>
      <p className="mb-3 mt-0.5 text-[12px] leading-relaxed text-text-secondary">
        {isNew
          ? `Save a draft first, then generate four options for this ${noun} in the Studio.`
          : `Open the Studio with “${titleFor(item)}” already filled in.`}
      </p>
      {isNew ? (
        <Button variant="secondary" icon="generate" disabled>
          Open the Studio
        </Button>
      ) : (
        <Link
          to={item.kind === 'restaurant' ? `/studio/freeform?item=${encodeURIComponent(item.id)}` : `/studio/${encodeURIComponent(item.id)}`}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-border-strong bg-surface-card px-3.5 text-[13px] font-semibold text-primary outline-none transition-colors hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus"
        >
          Open the Studio
        </Link>
      )}
    </Panel>
  )
}

/**
 * How to begin a new item. A blank form is the default and always works;
 * copying an existing one is the shortcut editors actually reach for — most
 * new fast hacks are a variation on one that exists — and the Studio is the
 * way in for someone who has the picture in their head first.
 *
 * Shown only while the draft is untouched, and dismissed by the first edit.
 */
export function StartStrip({
  kind,
  items,
  softCards = false,
  onCopy,
}: {
  kind: ContentItem['kind']
  items: ContentItem[]
  softCards?: boolean
  onCopy: (source: ContentItem) => void
}) {
  const noun = KIND_NOUN[kind]
  const candidates = items.filter((i) => i.kind === kind)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const shown = candidates.filter((i) => titleFor(i).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6)

  return (
    <Panel
      as="section"
      padding="md"
      aria-label="Ways to start"
      className={clsx('animate-fade-up', softCards && 'border-0 shadow-raised')}
    >
      <h2 className="text-[15px] font-bold text-brand-navy">How do you want to start?</h2>
      <p className="mb-3 mt-0.5 text-[12px] text-text-tertiary">
        Or just start typing below — a blank {noun} is the default.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button variant="plain"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          disabled={candidates.length === 0}
          className={clsx(
            'flex flex-col items-start gap-0.5 rounded-xl p-3 text-left outline-none transition-[background-color,transform] hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98] disabled:opacity-50',
            softCards ? 'border-0 bg-surface-card shadow-raised' : 'border border-border-default bg-background-warm',
          )}
        >
          <span className="text-[13px] font-semibold text-text-primary">Copy an existing {noun}</span>
          <span className="text-[12px] text-text-secondary">Start from one that is close, then change it.</span>
        </Button>
        <Link
          to="/studio/freeform"
          className={clsx(
            'flex flex-col items-start gap-0.5 rounded-xl p-3 text-left outline-none transition-[background-color,transform] hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98]',
            softCards ? 'border-0 bg-surface-card shadow-raised' : 'border border-border-default bg-background-warm',
          )}
        >
          <span className="text-[13px] font-semibold text-text-primary">Make the picture first</span>
          <span className="text-[12px] text-text-secondary">Open the Studio, then come back and describe it.</span>
        </Link>
      </div>
      {open && (
        <div className="mt-3 overflow-hidden rounded-xl border border-border-default">
          <Input unstyled
            autoFocus
            aria-label={`Search ${noun}s to copy`}
            placeholder={`Search ${noun}s`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full border-b border-border-divider bg-transparent px-3 py-2 text-[13px] outline-none placeholder:text-text-tertiary"
          />
          <ul className="max-h-48 overflow-y-auto p-1">
            {shown.map((i) => (
              <li key={i.id}>
                <Button variant="plain"
                  type="button"
                  onClick={() => onCopy(i)}
                  className="w-full rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-text-primary hover:bg-background-warm"
                >
                  {titleFor(i)}
                </Button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2.5 py-2 text-[12px] text-text-secondary">Nothing matches.</li>}
          </ul>
        </div>
      )}
    </Panel>
  )
}
