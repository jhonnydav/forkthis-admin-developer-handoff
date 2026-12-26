import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AdminShell } from '@/layout/AdminShell'
import { ContentWorkspace } from '@/layout/ContentWorkspace'
import { ErrorScreen } from '@/screens/ErrorScreen'
import { SignIn } from '@/screens/SignIn'
import { ReviewQueue } from '@/screens/ReviewQueue'
import { ReviewDetail } from '@/screens/ReviewDetail'
import { LoadingState } from '@/components/ui'
import { NotFound } from '@/screens/NotFound'

/**
 * The analytics routes are code-split.
 *
 * The reason is one file: `data/population.ts` is ~670KB of generated
 * fixture, and every analytics screen imports it. Bundled eagerly it lands
 * in the entry chunk, so someone signing in to approve one recipe downloads
 * the entire synthetic population first. Splitting these three routes moves
 * it behind the click that actually needs it.
 *
 * The studio is split too. The three analytics routes mirror the
 * three decisions in the Analyse rail: overall health, people and behaviour, and content.
 */
const LocalParity = import.meta.env.DEV ? lazy(() => import('@/screens/LocalParity').then(m=>({default:m.LocalParity}))) : null
const StudioRoute = lazy(() => import('@/studio/StudioRoute').then((m) => ({ default: m.StudioRoute })))
const Overview = lazy(() => import('@/screens/Overview').then((m) => ({ default: m.Overview })))
const People = lazy(() => import('@/screens/People').then((m) => ({ default: m.People })))
const ContentPerformance = lazy(() =>
  import('@/screens/ContentPerformance').then((m) => ({ default: m.ContentPerformance })),
)
const Support = lazy(() => import('@/screens/Support').then((m) => ({ default: m.Support })))
const FeedbackInbox = lazy(() => import('@/screens/FeedbackInbox').then((m) => ({ default: m.FeedbackInbox })))
const Settings = lazy(() => import('@/screens/Settings').then((m) => ({ default: m.Settings })))
const DesignSystem = lazy(() => import('@/screens/DesignSystem').then((m) => ({ default: m.DesignSystem })))

/** Matches the shape of what is loading — a bare spinner makes the layout
 * jump when the chunk lands. */
function Loading() {
  return <LoadingState label="Loading this section…" />
}

const split = (node: ReactNode) => <Suspense fallback={<Loading />}>{node}</Suspense>

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignIn />, errorElement: <ErrorScreen /> },
  { path: '/forgot-password', element: <Navigate to="/sign-in" replace />, errorElement: <ErrorScreen /> },
  { path: '/reset-password', element: <Navigate to="/sign-in" replace />, errorElement: <ErrorScreen /> },
  {
    element: <AdminShell />,
    /* Deliberately NOT wrapped in AdminShell. The shell is one of the
     * things that can throw (it reads the content store), and re-rendering
     * it to decorate its own failure is how an error page becomes an
     * infinite loop. The screen carries its own way home instead. */
    errorElement: <ErrorScreen />,
    children: [
      { path: '/', element: split(<Overview />) },
      ...(LocalParity && /^http:\/\/(127\.0\.0\.1|localhost):5294$/.test(location.origin) ? [{path:'/local-parity',element:split(<LocalParity />)}] : []),
      { path: '/users', element: split(<People />) },
      // Keep old analytics bookmarks useful after consolidating five pages
      // into three. The destination owns the same filters and metrics.
      { path: '/engagement', element: <Navigate to="/users" replace /> },
      { path: '/tracking', element: <Navigate to="/users" replace /> },
      { path: '/performance', element: split(<ContentPerformance />) },
      // ForkStudio replaced the Content section; old content links land here.
      {
        element: <ContentWorkspace />,
        children: [
          { path: '/content', element: split(<StudioRoute />) },
          { path: '/review', element: <ReviewQueue /> },
          { path: '/review/:id', element: <ReviewDetail /> },
        ],
      },
      { path: '/create', element: <Navigate to="/content?create=1" replace /> },
      { path: '/create/*', element: <Navigate to="/content" replace /> },
      { path: '/content/*', element: <Navigate to="/content" replace /> },
      { path: '/studio', element: <Navigate to="/content" replace /> },
      { path: '/studio/*', element: <Navigate to="/content" replace /> },
      { path: '/presets', element: <Navigate to="/content" replace /> },
      { path: '/media', element: <Navigate to="/content" replace /> },
      { path: '/media/*', element: <Navigate to="/content" replace /> },
      { path: '/images/*', element: <Navigate to="/content" replace /> },
      { path: '/design-system', element: split(<DesignSystem />) },
      { path: '/feedback', element: split(<FeedbackInbox />) },
      { path: '/support', element: split(<Support />) },
      { path: '/settings', element: split(<Settings />) },
      { path: '*', element: <NotFound /> },
    ],
  },
])
