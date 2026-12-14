import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { AdminShell } from '@/layout/AdminShell'
import { ErrorScreen } from '@/screens/ErrorScreen'
import { SignIn } from '@/screens/SignIn'
import { ContentList } from '@/screens/ContentList'
import { ContentEditor } from '@/screens/ContentEditor'
import { ReviewQueue } from '@/screens/ReviewQueue'
import { ReviewDetail } from '@/screens/ReviewDetail'
import { LoadingState } from '@/components/ui'
import { NotFound } from '@/screens/NotFound'

/**
 * The analytics routes are code-split; the content spine is not.
 *
 * The reason is one file: `data/population.ts` is ~670KB of generated
 * fixture, and every analytics screen imports it. Bundled eagerly it lands
 * in the entry chunk, so someone signing in to approve one recipe downloads
 * the entire synthetic population first. Splitting these three routes moves
 * it behind the click that actually needs it.
 *
 * The content screens stay eager: they are small, they are what most
 * sessions open, and splitting them would trade a real cost for a
 * theoretical one. The three routes mirror the three decisions in the
 * Analyse rail: overall health, people and behaviour, and content.
 */
const ImageQueue = lazy(() => import('@/screens/ImageQueue').then((m) => ({ default: m.ImageQueue })))
const Studio = lazy(() => import('@/screens/Studio').then((m) => ({ default: m.Studio })))
const CreatorHome = lazy(() => import('@/screens/create/CreatorFlow').then((m) => ({ default: m.CreatorHome })))
const CreatorNewRoute = lazy(() => import('@/screens/create/CreatorFlow').then((m) => ({ default: m.CreatorNewRoute })))
const ImageGeneratorPage = lazy(() => import('@/screens/images/ImageGeneratorPage').then((m) => ({ default: m.ImageGeneratorPage })))
const StudioCatalogue = lazy(() => import('@/screens/studio/StudioCatalogue').then((m) => ({ default: m.StudioCatalogue })))
const StudioWorkspace = lazy(() => import('@/screens/studio/StudioWorkspace').then((m) => ({ default: m.StudioWorkspace })))
const SimpleStudio = lazy(() => import('@/screens/studio/SimpleStudio').then((m) => ({ default: m.SimpleStudio })))
const StudioPresets = lazy(() => import('@/screens/studio/StudioPresets').then((m) => ({ default: m.StudioPresets })))
const StudioStyle = lazy(() => import('@/screens/StudioStyle').then((m) => ({ default: m.StudioStyle })))
const Overview = lazy(() => import('@/screens/Overview').then((m) => ({ default: m.Overview })))
const People = lazy(() => import('@/screens/People').then((m) => ({ default: m.People })))
const ContentPerformance = lazy(() =>
  import('@/screens/ContentPerformance').then((m) => ({ default: m.ContentPerformance })),
)
const BulkImport = lazy(() =>
  import('@/screens/BulkImport').then((m) => ({ default: m.BulkImport })),
)
const MediaLibrary = lazy(() =>
  import('@/screens/MediaLibrary').then((m) => ({ default: m.MediaLibrary })),
)
const Settings = lazy(() => import('@/screens/Settings').then((m) => ({ default: m.Settings })))

/** Matches the shape of what is loading — a bare spinner makes the layout
 * jump when the chunk lands. */
function Loading() {
  return <LoadingState label="Loading this section…" />
}

const split = (node: ReactNode) => <Suspense fallback={<Loading />}>{node}</Suspense>

function NewContentRoute() {
  const { kind } = useParams()
  const [params] = useSearchParams()
  const title = params.get('title')
  if (kind === 'recipes' || kind === 'hacks') {
    return <Navigate replace to={`/create/${kind}/new${title ? `?title=${encodeURIComponent(title)}` : ''}`} />
  }
  return <ContentEditor />
}

function ContentDetailRoute() {
  const { kind } = useParams()
  return kind === 'recipes' || kind === 'hacks' ? split(<CreatorNewRoute />) : <ContentEditor />
}

function StudioIndex() {
  const [params] = useSearchParams()
  const item = params.get('item')
  return item ? <Navigate to={`/studio/freeform?item=${encodeURIComponent(item)}`} replace /> : split(<StudioCatalogue />)
}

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
      { path: '/users', element: split(<People />) },
      // Keep old analytics bookmarks useful after consolidating five pages
      // into three. The destination owns the same filters and metrics.
      { path: '/engagement', element: <Navigate to="/users" replace /> },
      { path: '/tracking', element: <Navigate to="/users" replace /> },
      { path: '/performance', element: split(<ContentPerformance />) },
      // Static segment ordered before the dynamic :id route so it wins the match.
      { path: '/content/import', element: split(<BulkImport />) },
      { path: '/content/:kind', element: <ContentList /> },
      { path: '/create', element: split(<CreatorHome />) },
      { path: '/create/:kind/:id', element: split(<CreatorNewRoute />) },
      { path: '/content/:kind/new', element: <NewContentRoute /> },
      { path: '/content/:kind/:id', element: <ContentDetailRoute /> },
      { path: '/images/generate', element: split(<ImageGeneratorPage />) },
      { path: '/studio', element: <StudioIndex /> },
      { path: '/studio/freeform', element: split(<Studio />) },
      { path: '/studio/advanced/:dishId', element: split(<StudioWorkspace />) },
      { path: '/studio/:dishId', element: split(<SimpleStudio />) },
      { path: '/presets', element: split(<StudioPresets />) },
      { path: '/studio/style', element: split(<StudioStyle />) },
      { path: '/media', element: split(<MediaLibrary />) },
      { path: '/media/queue', element: split(<ImageQueue />) },
      { path: '/review', element: <ReviewQueue /> },
      { path: '/review/:id', element: <ReviewDetail /> },
      { path: '/design-system', element: <Navigate to="/content/recipes" replace /> },
      { path: '/settings', element: split(<Settings />) },
      { path: '*', element: <NotFound /> },
    ],
  },
])
