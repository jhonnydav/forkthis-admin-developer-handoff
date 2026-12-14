import { useAssets } from '@/state/assetStore'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import clsx from 'clsx'
import { Button, buttonClass, EmptyState, LiveMessage, Notice, Segmented, SideSheet } from '@/components/ui'
import { buildNotifications, type Notification } from '@/lib/notifications'
import { dispatchContent, useContentItems } from '@/state/contentStore'
import { useGenerationJobs } from '@/state/generationStore'
import { useIngestionJobs } from '@/state/ingestionStore'
import { markRead, markUnread, useNotificationReads } from '@/state/notificationReads'
import { useRole } from '@/state/session'
import { useSettings } from '@/state/settingsStore'
import { useStorageFailing } from '@/state/storageHealth'
import { useStudioReviews } from '@/state/studioReviews'
import { AppIcons } from '@/theme/icons'

const TONE_DOT: Record<Notification['tone'], string> = {
  attention: 'bg-accent',
  info: 'bg-primary',
  error: 'bg-error-red',
}

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()

function when(iso: string): string {
  const date = new Date(iso)
  return isToday(iso)
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

export function NotificationCentre({ triggerClassName }: { triggerClassName?: string }) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'unread' | 'all'>('unread')
  const [published, setPublished] = useState('')
  const items = useContentItems()
  const generations = useGenerationJobs()
  const imports = useIngestionJobs()
  const reviews = useStudioReviews()
  const assets = useAssets()
  const { requiredForPublish } = useSettings()
  const role = useRole() ?? 'editor'
  const reads = useNotificationReads()
  const storageFailing = useStorageFailing()

  const all = buildNotifications({ items, generations, imports, reviews, assets, required: requiredForPublish, role })
  const unread = all.filter((n) => !reads.includes(n.id))
  const shown = filter === 'unread' ? unread : all
  const groups = [
    { label: 'Today', rows: shown.filter((n) => isToday(n.at)) },
    { label: 'Earlier', rows: shown.filter((n) => !isToday(n.at)) },
  ].filter((group) => group.rows.length > 0)

  const close = () => {
    setOpen(false)
    setPublished('')
  }

  const publish = (notification: Notification) => {
    const title = items.find((item) => item.id === notification.publishId)
    if (!notification.publishId || title?.status !== 'approved') return
    dispatchContent({ type: 'publish', id: notification.publishId })
    setPublished(notification.title.replace(' is approved, not published', ' is now published.'))
  }

  return (
    <>
      <Button
        variant="plain"
        type="button"
        aria-haspopup="dialog"
        aria-label={unread.length > 0 ? `Notifications, ${unread.length} unread` : 'Notifications'}
        onClick={() => setOpen(true)}
        className={clsx('relative flex size-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-surface-card text-text-primary outline-none hover:border-text-tertiary focus-visible:ring-2 focus-visible:ring-focus', triggerClassName)}
      >
        <HugeiconsIcon icon={AppIcons.notifications} size={18} strokeWidth={1.8} />
        {unread.length > 0 && (
          <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold tabular-nums text-on-primary">
            {unread.length > 99 ? '99+' : unread.length}
          </span>
        )}
      </Button>
      {open && (
        <SideSheet
          open
          size="sm"
          onClose={close}
          title="Notifications"
          titleId="notifications-title"
          footer={
            <Button variant="secondary" size="sm" disabled={unread.length === 0} onClick={() => markRead(unread.map((n) => n.id))}>
              Mark all as read
            </Button>
          }
        >
          <div className="flex flex-col gap-3">
            {storageFailing && (
              <Notice tone="error" title="Changes are not being saved">
                This browser's storage is full or blocked. Your work stays only until you close this tab.
              </Notice>
            )}
            <Segmented
              size="sm"
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'unread', label: `Unread (${unread.length})` },
                { value: 'all', label: `All (${all.length})` },
              ]}
            />
            <LiveMessage className={published ? 'text-[13px] font-semibold text-text-primary' : 'sr-only'}>{published}</LiveMessage>
            {shown.length === 0 && (
              <EmptyState
                kind="success"
                icon="done"
                headingLevel={3}
                title="You're up to date"
                description={all.length > 0 ? 'Everything here has been read. Choose All to see what is still open.' : 'Reviews, images and imports that need you will show up here.'}
              />
            )}
            {groups.map((group) => (
              <section key={group.label} aria-label={group.label}>
                <h3 className="eyebrow pb-1">{group.label}</h3>
                <ul className="divide-y divide-border-divider">
                  {group.rows.map((n) => {
                    const isRead = reads.includes(n.id)
                    return (
                      <li key={n.id} className="flex gap-3 py-3">
                        <span aria-hidden className={clsx('mt-1.5 size-2 shrink-0 rounded-full', isRead ? 'bg-border-strong' : TONE_DOT[n.tone])} />
                        <div className="min-w-0 flex-1">
                          <p className={clsx('break-words text-[13px] text-text-primary', !isRead && 'font-semibold')}>
                            {!isRead && <span className="sr-only">Unread. </span>}
                            {n.title}
                          </p>
                          <p className="line-clamp-2 break-words text-[12px] text-text-secondary">{n.detail}</p>
                          <p className="text-[11px] text-text-secondary">{when(n.at)}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Link to={n.to} className={buttonClass({ variant: 'secondary', size: 'sm' })} onClick={() => { markRead([n.id]); close() }}>
                              {n.cta}
                            </Link>
                            {n.publishId && <Button size="sm" onClick={() => publish(n)}>Publish</Button>}
                            <Button variant="ghost" size="sm" onClick={() => (isRead ? markUnread(n.id) : markRead([n.id]))}>
                              {isRead ? 'Mark unread' : 'Mark read'}
                            </Button>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </SideSheet>
      )}
    </>
  )
}
