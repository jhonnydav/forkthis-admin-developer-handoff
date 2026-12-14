import { Dialog } from '@/components/ui/Dialog'
import { Button } from "@/components/ui/Button"
import { type ReactNode } from 'react'

/** Native modal keeps focus inside, supports Escape, and restores the trigger. */
export function InsightDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {

  return (
    <Dialog onDismiss={onClose} aria-labelledby="insight-dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto max-h-[85vh] w-[min(600px,calc(100%-2rem))] overflow-y-auto rounded-2xl border-0 bg-surface-card p-5 text-text-primary shadow-raised backdrop:bg-primary/40 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id="insight-dialog-title" className="text-lg font-semibold">{title}</h2>
        <Button variant="plain" type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-[13px] font-semibold text-primary hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus">Close</Button>
      </div>
      {children}
    </Dialog>
  )
}
