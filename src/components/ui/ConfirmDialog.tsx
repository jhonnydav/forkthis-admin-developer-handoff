import type { ReactNode } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'

/** One yes/no question before anything that changes what people can see. */
export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel }: {
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog onDismiss={onCancel} aria-labelledby="confirm-title" className="m-auto w-[min(92vw,420px)] rounded-2xl p-5">
      <h2 id="confirm-title" className="text-[17px] font-bold text-text-primary">{title}</h2>
      <div className="mt-2 text-[13px] text-text-secondary">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Dialog>
  )
}
