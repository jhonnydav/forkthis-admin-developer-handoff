/**
 * The ForkThis! logo tile: navy with a white "F!" (2026-09-25, matching
 * app-web). The wordmark beside it is navy too — see AdminShell.
 */
export function LogoMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'size-7 rounded-lg' : 'size-9 rounded-xl'
  const text = size === 'sm' ? 'text-[13px]' : 'text-base'
  return (
    <span className={`flex ${box} shrink-0 items-center justify-center bg-brand-navy`}>
      <span className={`${text} font-extrabold text-text-on-dark`}>F!</span>
    </span>
  )
}
