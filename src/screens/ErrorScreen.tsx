import { Notice } from '@/components/ui/Feedback'
import { Link, useRouteError } from 'react-router-dom'
import { Button, buttonClass } from '@/components/ui'

/**
 * The console had no error boundary at all: any throw during render — and,
 * far more likely in the field, a lazy chunk that fails to load on a poor
 * connection — produced a white page with no way back.
 *
 * This says which of those happened, because the answer changes what the
 * reader should do: a failed chunk is worth retrying, a genuine crash is
 * not. Reload is a real reload rather than a router navigation, since a
 * half-loaded module graph is exactly what we are recovering from.
 */
export function ErrorScreen() {
  const error = useRouteError()
  const message = error instanceof Error ? error.message : String(error ?? 'Unknown error')
  /** Vite names a failed dynamic import distinctly enough to tell the two
   * cases apart without guessing from the stack. */
  const isChunkFailure = /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(
    message,
  )

  return (
    <div className="min-h-screen bg-background-base px-6">
      <div className="mx-auto max-w-lg py-16">
      <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-eyebrow">
        {isChunkFailure ? 'Could not load this section' : 'Something broke'}
      </p>
      <h1 className="mb-2 text-[28px] font-bold leading-tight tracking-[-0.045em] text-brand-navy">
        {isChunkFailure ? 'That screen did not finish downloading.' : 'This screen stopped working.'}
      </h1>
      <p className="mb-5 text-[13px] leading-relaxed text-text-secondary">
        {isChunkFailure
          ? 'The console loads each section on demand, and this one did not arrive. Your work is not affected — reloading usually fixes it.'
          : 'Nothing you had already saved is lost — the catalogue is stored separately from the screen. Anything unsaved on the previous screen is gone.'}
      </p>

      <div className="mb-6 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => window.location.reload()}>
          Reload
        </Button>
        <Link to="/" className={buttonClass({ variant: 'secondary' })}>
          Back to Overview
        </Link>
      </div>

      <Notice tone="info">If reloading does not help, return to Overview and open the section again.</Notice>
      </div>
    </div>
  )
}
