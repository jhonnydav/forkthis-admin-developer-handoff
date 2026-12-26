/** The only authorized hosted static review; this is not authentication. */
export function hostedReviewAllowed(): boolean {
  return import.meta.env.VITE_FORKTHIS_HOSTED_REVIEW === 'true'
    && import.meta.env.VITE_FORKTHIS_FLOW_DEMO === 'true'
    && typeof location !== 'undefined'
    && location.origin === 'https://forkthis-admin-review.vercel.app'
}

/** Local developer workspace or explicit, host-scoped, synthetic review. */
export function localWorkspaceAllowed(): boolean {
  return hostedReviewAllowed() || (import.meta.env.DEV && typeof location !== 'undefined'
    && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
}
