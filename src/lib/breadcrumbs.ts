export type Crumb = { label: string; to?: string }

const KIND: Record<string, string> = { recipes: 'Recipes', hacks: 'Fast hacks', restaurants: 'Restaurants' }

/**
 * Where a path sits in the console, as breadcrumbs. The last crumb is the
 * current page and has no link. Unknown paths fall back to a single crumb so
 * a new route never shows a wrong trail.
 */
export function crumbsFor(pathname: string): Crumb[] {
  const parts = pathname.split('/').filter(Boolean)
  const [first, second, third] = parts
  const content: Crumb = { label: 'Content', to: '/content/recipes' }
  if (parts.length === 0) return [{ label: 'Overview' }]
  switch (first) {
    case 'users': return [{ label: 'Analyse' }, { label: 'People' }]
    case 'performance': return [{ label: 'Analyse' }, { label: 'Content analytics' }]
    case 'review': return second ? [{ label: 'Content', to: '/content' }, { label: 'Review', to: '/review' }, { label: 'Item' }] : [{ label: 'Content', to: '/content' }, { label: 'Review' }]
    case 'feedback': return [{ label: 'Analyse' }, { label: 'Feedback' }]
    case 'settings': return [{ label: 'Settings' }]
    case 'media': return second === 'queue' ? [content, { label: 'Media library', to: '/media' }, { label: 'Image queue' }] : [content, { label: 'Media library' }]
    case 'images': return [content, { label: 'Generate images' }]
    case 'presets': return [content, { label: 'Image presets' }]
    case 'studio': return [content, { label: 'Image studio' }]
    case 'create': {
      if (!second) return [content, { label: 'Create' }]
      return [content, { label: KIND[second] ?? 'Create', to: `/content/${second}` }, { label: 'Edit dish' }]
    }
    case 'content': {
      if (!second) return [{label:'Content'}]
      if (second === 'import') return [content, { label: 'Bulk import' }]
      const kind = { label: KIND[second ?? ''] ?? 'Content', to: second ? `/content/${second}` : undefined }
      if (!third) return [content, { ...kind, to: undefined }]
      return [content, kind, { label: third === 'new' ? 'New' : 'Edit' }]
    }
    default: return [{ label: 'ForkThis admin' }]
  }
}
