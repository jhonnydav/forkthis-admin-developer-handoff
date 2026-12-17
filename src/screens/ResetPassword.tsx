import { Notice } from '@/components/ui/Feedback'
import { Input } from "@/components/ui/Field"
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { AuthLayout } from '@/layout/AuthLayout'
import { Button, Panel } from '@/components/ui'

/**
 * Set-new-password half of the flow, reached from the forgot-password
 * confirmation screen. In a real backend this route only works with a valid
 * token from the emailed link; here (D-8) it accepts any visit, since there
 * is no token to check.
 */

const MIN_LENGTH = 8

export function ResetPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const email = params.get('email')

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < MIN_LENGTH) {
      setError(`Password must be at least ${MIN_LENGTH} characters.`)
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setError(null)
    setDone(true)
  }

  return (
    <AuthLayout
      left={
        <>
          <h1 className="max-w-lg text-[34px] font-extrabold leading-[1.12] tracking-[-0.03em] text-brand-navy">
            Set a new password.
          </h1>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-text-secondary">
            {email ? (
              <>
                Choose a new password for{' '}
                <span className="font-semibold text-text-primary">{email}</span>.
              </>
            ) : (
              'Choose a new password for your account.'
            )}
          </p>
        </>
      }
    >
      <Panel padding="lg">
        {!done ? (
          <form onSubmit={handleSubmit} noValidate>
            <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-icon-well text-icon-well-ink">
              <HugeiconsIcon icon={AppIcons.lock} size={19} strokeWidth={1.8} />
            </span>
            <h2 className="mb-1 text-[17px] font-extrabold tracking-[-0.02em] text-brand-navy">
              New password
            </h2>
            <p className="mb-5 text-[12px] leading-relaxed text-text-secondary">
              At least {MIN_LENGTH} characters.
            </p>

            <div className="flex flex-col gap-3">
              <div>
                <label htmlFor="reset-password" className="mb-1 block text-[12px] font-semibold text-text-secondary">
                  New password
                </label>
                <div className="flex items-center gap-2 rounded-lg border border-border-strong bg-background-base px-2.5 py-2 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus/15">
                  <HugeiconsIcon
                    icon={AppIcons.lock}
                    size={15}
                    strokeWidth={1.8}
                    className="shrink-0 text-text-secondary"
                  />
                  <Input unstyled
                    id="reset-password" aria-invalid={Boolean(error && password.length < MIN_LENGTH)} aria-describedby={error ? "auth-error" : undefined}
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-transparent text-[13px] outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="confirm-password" className="mb-1 block text-[12px] font-semibold text-text-secondary">
                  Confirm password
                </label>
                <div className="flex items-center gap-2 rounded-lg border border-border-strong bg-background-base px-2.5 py-2 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus/15">
                  <HugeiconsIcon
                    icon={AppIcons.lock}
                    size={15}
                    strokeWidth={1.8}
                    className="shrink-0 text-text-secondary"
                  />
                  <Input unstyled
                    id="confirm-password" aria-invalid={Boolean(error && password !== confirm)} aria-describedby={error ? "auth-error" : undefined}
                    type="password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-transparent text-[13px] outline-none"
                  />
                </div>
              </div>

              {error && <Notice id="auth-error" tone="error">{error}</Notice>}

              <Button variant="primary" type="submit" className="mt-1 w-full">
                Update password
              </Button>
            </div>

            <Link
              to="/sign-in"
              className="mt-5 flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary hover:text-text-primary"
            >
              <HugeiconsIcon icon={AppIcons.back} size={13} strokeWidth={2} />
              Back to sign in
            </Link>
          </form>
        ) : (
          <div>
            <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-icon-well text-icon-well-ink">
              <HugeiconsIcon icon={AppIcons.approved} size={19} strokeWidth={1.8} />
            </span>
            <h2 className="mb-1 text-[17px] font-extrabold tracking-[-0.02em] text-brand-navy">
              Password updated
            </h2>
            <p className="mt-2 text-[13px] font-semibold text-text-secondary">Demo build: no email is sent and no password is changed.</p>
            <p className="mb-5 text-[12px] leading-relaxed text-text-secondary">
              You can sign in with your new password now.
            </p>

            <Button variant="primary" className="w-full" onClick={() => navigate('/sign-in')}>
              Continue to sign in
            </Button>
          </div>
        )}
      </Panel>
    </AuthLayout>
  )
}
