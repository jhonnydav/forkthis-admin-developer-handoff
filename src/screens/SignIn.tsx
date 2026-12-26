import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Panel } from '@/components/ui'
import { setRole } from '@/state/session'
import { localWorkspaceAllowed } from '@/lib/handoffMode'

export function SignIn() {
  const navigate = useNavigate()
  const location = useLocation()
  const local = localWorkspaceAllowed()
  const hosted = local && window.location.origin === 'https://forkthis-admin-review.vercel.app'
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
  const destination = from?.pathname?.startsWith('/') && !from.pathname.startsWith('//')
    ? from.pathname + (from.search ?? '') : '/content/recipes'
  return <main className="mx-auto max-w-xl p-8">
    <Panel padding="lg">
      <h1 className="text-2xl font-bold text-brand-navy">ForkThis Admin</h1>
      <p className="mt-2 text-sm text-text-secondary">{local
        ? hosted ? 'This hosted design review uses sample data and simulated image generation. No production account or service is connected. Changes stay in this browser.' : 'Open a local workspace to develop the content tools. Changes stay in this browser.'
        : 'Sign-in is not configured. This build cannot accept accounts or access admin data.'}</p>
      {local && <Button className="mt-4" onClick={() => { setRole('admin'); navigate(destination, { replace: true }) }}>{hosted ? 'Open review workspace' : 'Open local workspace'}</Button>}
    </Panel>
  </main>
}
