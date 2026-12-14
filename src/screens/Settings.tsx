import { Notice } from '@/components/ui/Feedback'
import { Button } from "@/components/ui/Button"
import { useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { EmptyState } from '@/components/ui'
import { useContentItems } from '@/state/contentStore'
import { getRole, useRole } from '@/state/session'
import { NotPermittedError, getSettings, updateSettings, useSettings, type Settings as StoredSettings } from '@/state/settingsStore'
import { AppIcons } from '@/theme/icons'
import { LeaveDialog } from '@/screens/editor/LeaveDialog'
import { draftFrom, isDirty, patchFrom, sameRules, type Draft } from '@/screens/settings/draft'
import { ImageSettings } from '@/screens/settings/ImageSettings'
import { NewContent } from '@/screens/settings/NewContent'
import { PublishingRules } from '@/screens/settings/PublishingRules'
import { SettingsHeader } from '@/screens/settings/SettingsHeader'
import { SettingsRail } from '@/screens/settings/SettingsRail'

/** Local edits plus the stored settings they were made against. */
type Edits = { base: StoredSettings; draft: Draft }

/**
 * A-15, narrow scope (2026-09-15): only the settings that still drive
 * behaviour — required to publish, default category, image house style —
 * with the image model shown read-only. Accounts, the assistant and the
 * budget alert stay removed and are never written from here.
 *
 * Nothing is applied until Save, so a half-edited rule list never gates
 * anyone's submit in the meantime.
 */
export function Settings() {
  const role = useRole()
  const settings = useSettings()
  const items = useContentItems()
  const [edits, setEdits] = useState<Edits | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const dirty = edits !== null && isDirty(edits.draft, settings)
  /**
   * Derived, not synced by an effect. Dirty edits always win. Clean edits
   * (e.g. whitespace-only, which is not a change) are kept only while the
   * store is what they were made against — so typing a space is not undone,
   * but a store change made while they are clean replaces them.
   */
  const draft = edits && (dirty || edits.base === settings) ? edits.draft : draftFrom(settings)
  const isAdmin = role === 'admin'

  /** The blocker, Cmd+S and the leave dialog read refs: they act at event
   * time, after this screen's own Save may already have committed. The store
   * is read directly for the same reason. */
  const editsRef = useRef(edits)
  useEffect(() => {
    editsRef.current = edits
  }, [edits])
  // Only an admin has anything to lose: switching "Viewing as" to editor hides
  // the form, so its edits must not hold navigation hostage.
  const dirtyNow = () =>
    getRole() === 'admin' && editsRef.current !== null && isDirty(editsRef.current.draft, getSettings())

  const blocker = useBlocker(dirtyNow)
  const savedTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(savedTimer.current), [])

  /** Reload and tab close, which the router never sees. */
  useEffect(() => {
    if (!dirty || !isAdmin) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty, isAdmin])

  const update = (patch: Partial<Draft>) => setEdits({ base: settings, draft: { ...draft, ...patch } })

  /** Only the three keys; `updateSettings` still refuses a non-admin, and
   * that refusal is shown rather than swallowed. */
  const save = (): boolean => {
    const current = editsRef.current
    if (!current) return true
    try {
      updateSettings(role, patchFrom(current.draft))
    } catch (e) {
      if (e instanceof NotPermittedError) {
        setBanner(`Not saved — ${e.message}.`)
        return false
      }
      throw e
    }
    editsRef.current = null
    setEdits(null)
    setBanner(null)
    setSaved(true)
    // One timer at a time, so a second save gets its full two seconds.
    window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSaved(false), 2000)
    return true
  }

  const discard = () => {
    editsRef.current = null
    setEdits(null)
    setBanner(null)
  }

  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  /** Cmd/Ctrl+S. Kept off the browser's "Save page" on this screen even when
   * there is nothing to save. */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 's') return
      e.preventDefault()
      const current = editsRef.current
      if (current && isDirty(current.draft, getSettings())) saveRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const toggleRule = (key: string) => {
    const on = draft.requiredForPublish.includes(key)
    update({ requiredForPublish: on ? draft.requiredForPublish.filter((k) => k !== key) : [...draft.requiredForPublish, key] })
  }

  return (
    <div>
      <SettingsHeader canEdit={isAdmin} dirty={dirty} savedJustNow={saved} onDiscard={discard} onSave={save} />

      {blocker.state === 'blocked' && (
        <LeaveDialog
          noun="settings"
          title="Save changes to settings?"
          description="Your changes to settings aren’t saved yet."
          onStay={() => blocker.reset?.()}
          onDiscard={() => {
            discard()
            blocker.proceed?.()
          }}
          onSaveAndLeave={() => {
            if (save()) blocker.proceed?.()
            else blocker.reset?.()
          }}
        />
      )}

      {banner && (
        <Notice tone="error"

          className="mt-4 flex max-w-[960px] items-start gap-2 rounded-xl border border-border-strong bg-surface-card px-4 py-3 text-[13px] font-semibold text-text-primary"
        >
          <HugeiconsIcon icon={AppIcons.alert} size={16} strokeWidth={1.8} aria-hidden className="mt-px shrink-0" />
          <p className="min-w-0 flex-1">{banner}</p>
          <Button variant="plain"
            type="button"
            aria-label="Dismiss"
            onClick={() => setBanner(null)}
            className="shrink-0 rounded-md p-0.5 text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
          >
            <HugeiconsIcon icon={AppIcons.close} size={14} strokeWidth={1.8} aria-hidden />
          </Button>
        </Notice>
      )}

      {isAdmin ? (
        <div className="mt-6 grid gap-6 xl:grid-cols-[180px_minmax(0,760px)]">
          <SettingsRail rulesChanged={!sameRules(draft.requiredForPublish, settings.requiredForPublish)} />
          <div className="flex min-w-0 max-w-[760px] flex-col gap-4">
            <PublishingRules
              required={draft.requiredForPublish}
              stored={settings.requiredForPublish}
              items={items}
              onToggle={toggleRule}
              onRemove={(key) => update({ requiredForPublish: draft.requiredForPublish.filter((k) => k !== key) })}
            />
            <NewContent category={draft.defaultCategory} onChange={(defaultCategory) => update({ defaultCategory })} />
            <ImageSettings
              houseStyle={draft.imageHouseStyle}
              imageModel={settings.imageModel}
              onChange={(imageHouseStyle) => update({ imageHouseStyle })}
            />
          </div>
        </div>
      ) : (
        <EmptyState kind="permission" icon="lock" title="Settings are admin-only" description="Ask an admin to change publishing rules, the default category or the image house style." className="mt-6 max-w-[760px]" />
      )}
    </div>
  )
}
