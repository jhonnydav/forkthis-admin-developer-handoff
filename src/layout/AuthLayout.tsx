import type { ReactNode } from 'react'
import { Badge } from '@/components/ui'

/**
 * Shared shell for every unauthenticated screen — sign-in, forgot-password,
 * reset-password. Same two-column frame (brand + copy on the left, the one
 * task on the right) so moving between them doesn't feel like leaving the
 * product, just changing what's being asked.
 */
export function AuthLayout({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background-base">
      <div className="mx-auto grid min-h-screen max-w-5xl grid-cols-1 items-center gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <div>
          <div className="mb-6 flex items-center gap-2">
            <span className="text-[17px] font-extrabold tracking-[-0.03em] text-text-primary">
              ForkThis
            </span>
            <Badge variant="neutral">Admin</Badge>
          </div>
          {left}
        </div>
        <div>{children}</div>
      </div>
    </div>
  )
}
