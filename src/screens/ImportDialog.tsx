import { Dialog } from '@/components/ui/Dialog'
import { LoadingState } from '@/components/ui/Feedback'
import { lazy, Suspense } from 'react'
import { Button } from '@/components/ui'

const BulkImport = lazy(() => import('@/screens/BulkImport').then((module) => ({ default: module.BulkImport })))

/** Native modal retains focus and restores it to the catalogue trigger. */
export function ImportDialog({ onClose }: { onClose: () => void }) {

  return (
    <Dialog onDismiss={onClose}

      aria-label="Bulk import"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      className="m-auto max-h-[90dvh] w-[min(96vw,1100px)] overflow-y-auto rounded-2xl bg-background-base p-5 text-text-primary shadow-raised backdrop:bg-text-primary/40 sm:p-8"
    >
      <div className="mb-3 flex justify-end">
        <Button variant="secondary" size="sm" onClick={onClose}>Close</Button>
      </div>
      <Suspense fallback={<LoadingState label="Loading import…" compact />}>
        <BulkImport />
      </Suspense>
    </Dialog>
  )
}
