/** A localhost-only developer workspace, not an authentication system. */
export function localWorkspaceAllowed(): boolean {
  return import.meta.env.DEV && typeof location !== 'undefined'
    && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
}
