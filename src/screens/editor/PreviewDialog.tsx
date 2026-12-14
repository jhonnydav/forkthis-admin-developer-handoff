import { Dialog } from '@/components/ui/Dialog'
import { ContentCardPreview } from '@/components/ContentCardPreview'
import { Button } from '@/components/ui'
import type { ContentItem } from '@/models/content'

export function PreviewDialog({ item, onClose }: { item: ContentItem; onClose: () => void }) {

  return (
    <Dialog onDismiss={onClose} aria-label="Live preview" onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto max-h-[90dvh] w-[min(92vw,440px)] overflow-y-auto rounded-2xl bg-background-base p-5 shadow-raised backdrop:bg-text-primary/40">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-[18px] font-medium text-brand-navy">Live preview</h2>
        <Button variant="secondary" size="sm" onClick={onClose}>Close</Button>
      </div>
      <ContentCardPreview item={item} softCard={item.kind === 'recipe'} />
    </Dialog>
  )
}
