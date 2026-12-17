import { Notice } from '@/components/ui/Feedback'
import { Input } from "@/components/ui/Field"
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { AuthLayout } from '@/layout/AuthLayout'
import { Button, Panel } from '@/components/ui'

/**
 * Request half of the forgot-password flow. Same mock contract as sign-in
 * (D-8): no email is actually sent, no token is actually issued. The "open
 * the link" button in the sent state stands in for the email a real backend
 * would deliver, so the flow can be walked end to end in one sitting.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!EMAIL_PATTERN.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    setError(null)
    setSent(true)
  }

  return (
    <AuthLayout
      left={
        <>
          <h1 className="max-w-lg text-[34px] font-extrabold leading-[1.12] tracking-[-0.03em] text-brand-navy">
            Forgot your password?
          </h1>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-text-secondary">
            Tell us the email on the account and we'll send a link to set a new one.
          </p>
        </>
      }
    >
      <Panel padding="lg">
        {!sent ? (
          <form onSubmit={handleSubmit} noValidate>
            <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-icon-well text-icon-well-ink">
              <HugeiconsIcon icon={AppIcons.mail} size={19} strokeWidth={1.8} />
            </span>
            <h2 className="mb-1 text-[17px] font-extrabold tracking-[-0.02em] text-brand-navy">
              Reset your password
            </h2>
            <p className="mb-5 text-[12px] leading-relaxed text-text-secondary">
              We'll send a reset link to this address.
            </p>

            <div className="flex flex-col gap-3">
              <div>
                <label htmlFor="recovery-email" className="mb-1 block text-[12px] font-semibold text-text-secondary">
                  Email
                </label>
                <div className="flex items-center gap-2 rounded-lg border border-border-strong bg-background-base px-2.5 py-2 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus/15">
                  <HugeiconsIcon
                    icon={AppIcons.mail}
                    size={15}
                    strokeWidth={1.8}
                    className="shrink-0 text-text-secondary"
                  />
                  <Input unstyled
                    id="recovery-email" aria-invalid={Boolean(error)} aria-describedby={error ? "auth-error" : undefined}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@forkthis.app"
                    className="w-full bg-transparent text-[13px] outline-none"
                  />
                </div>
              </div>

              {error && <Notice id="auth-error" tone="error">{error}</Notice>}

              <Button variant="primary" type="submit" className="mt-1 w-full">
                Send reset link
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
              <HugeiconsIcon icon={AppIcons.mail} size={19} strokeWidth={1.8} />
            </span>
            <h2 className="mb-1 text-[17px] font-extrabold tracking-[-0.02em] text-brand-navy">
              Check your email
            </h2>
            <p className="mt-2 text-[13px] font-semibold text-text-secondary">Demo build: no email is sent and no password is changed.</p>
            <p className="mb-5 text-[12px] leading-relaxed text-text-secondary">
              If an account exists for{' '}
              <span className="font-semibold text-text-primary">{email}</span>, a reset link is on
              its way.
            </p>

            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate(`/reset-password?email=${encodeURIComponent(email)}`)}
            >
              Continue to reset password
            </Button>

            <div className="mt-4 flex flex-col gap-2">
              <Button variant="plain"
                type="button"
                onClick={() => setSent(false)}
                className="text-left text-[12px] font-semibold text-text-secondary hover:text-text-primary"
              >
                Try a different email
              </Button>
              <Link
                to="/sign-in"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary hover:text-text-primary"
              >
                <HugeiconsIcon icon={AppIcons.back} size={13} strokeWidth={2} />
                Back to sign in
              </Link>
            </div>
          </div>
        )}
      </Panel>
    </AuthLayout>
  )
}
