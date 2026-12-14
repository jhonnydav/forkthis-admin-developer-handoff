import { Link } from 'react-router-dom'
import { Button, EmptyState, buttonClass } from '@/components/ui'
export function MediaEmpty({ state, libraryCutsActive = false, catalogueCutsActive = false, onUpload, onClearCuts, onClearCatalogue }: {
  state: 'library' | 'filtered'; libraryCutsActive?: boolean; catalogueCutsActive?: boolean; onUpload?: () => void; onClearCuts?: () => void; onClearCatalogue?: () => void
}) {
  return state === 'library' ? <EmptyState title="No images yet" icon="media" description="Upload a photo, or generate one from a recipe, fast hack or restaurant." actions={<>
    {onUpload && <Button icon="import" onClick={onUpload}>Upload a photo</Button>}
    <Link to="/content/recipes" className={buttonClass({ variant: 'secondary' })}>Go to content</Link>
  </>} /> : <EmptyState kind="filtered" title="No images match these filters" description={catalogueCutsActive ? 'Catalogue filters, set under Filters, are also hiding images.' : 'Try a different search or clear the library filters.'} actions={<>
    {libraryCutsActive && onClearCuts && <Button variant="secondary" size="sm" onClick={onClearCuts}>Clear library filters</Button>}
    {catalogueCutsActive && onClearCatalogue && <Button variant="secondary" size="sm" onClick={onClearCatalogue}>Clear catalogue filters</Button>}
  </>} />
}
