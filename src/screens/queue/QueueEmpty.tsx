import { Link } from 'react-router-dom'
import { Button, EmptyState, buttonClass } from '@/components/ui'
export function QueueEmpty({ state, decidedNote, localCutsActive, catalogueCutsActive, onClearCuts, onClearCatalogue }: {
  state: 'caughtUp' | 'filtered' | 'nothing' | 'nothingApproved'; decidedNote: string | null; localCutsActive: boolean; catalogueCutsActive: boolean; onClearCuts: () => void; onClearCatalogue: () => void
}) {
  if (state === 'caughtUp') return <EmptyState role="status" kind="success" icon="done" title="All caught up" description={decidedNote} actions={<Link to="/content/recipes" className={buttonClass({ variant: 'secondary', size: 'sm' })}>Back to content</Link>} />
  if (state === 'nothingApproved') return <EmptyState icon="reviewQueue" title="Nothing ready to publish." description="Approved items appear here for final publishing checks." />
  if (state === 'nothing') return <EmptyState icon="reviewQueue" title="Nothing waiting on review." description="Items submitted for review will appear here." />
  return <EmptyState kind="filtered" title="Nothing matches these filters" description={catalogueCutsActive ? 'Catalogue filters, set under Filters, are also hiding items.' : 'Try a different search or clear the queue filters.'} actions={<>
    {localCutsActive && <Button variant="secondary" size="sm" onClick={onClearCuts}>Clear queue filters</Button>}
    {catalogueCutsActive && <Button variant="secondary" size="sm" onClick={onClearCatalogue}>Clear catalogue filters</Button>}
  </>} />
}
