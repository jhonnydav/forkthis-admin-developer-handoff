import { Link } from 'react-router-dom'
import { EmptyState, buttonClass } from '@/components/ui'
export function NotFound() {
  return <EmptyState kind="error" icon="search" title="Page not found" description="This address may have changed. Choose a section to continue." actions={<>
    <Link to="/" className={buttonClass()}>Back to Overview</Link>
    <Link to="/content/recipes" className={buttonClass({ variant: 'secondary' })}>Open catalogue</Link>
  </>} />
}
