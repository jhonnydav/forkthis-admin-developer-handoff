import { describe, expect, it } from 'vitest'
import { crumbsFor } from '@/lib/breadcrumbs'

describe('crumbsFor', () => {
  it('names the area and the page, and links every crumb but the last', () => {
    expect(crumbsFor('/')).toEqual([{ label: 'Overview' }])
    expect(crumbsFor('/users')).toEqual([{ label: 'Analyse' }, { label: 'People' }])
    expect(crumbsFor('/review')).toEqual([{label:'Content',to:'/content'},{label:'Review'}])
    expect(crumbsFor('/review/example')).toEqual([{label:'Content',to:'/content'},{label:'Review',to:'/review'},{label:'Item'}])
    expect(crumbsFor('/feedback')).toEqual([{ label: 'Analyse' }, { label: 'Feedback' }])
    expect(crumbsFor('/content/hacks')).toEqual([{ label: 'Content', to: '/content/recipes' }, { label: 'Fast hacks' }])
    expect(crumbsFor('/create/recipes/abc')).toEqual([{ label: 'Content', to: '/content/recipes' }, { label: 'Recipes', to: '/content/recipes' }, { label: 'Edit dish' }])
    expect(crumbsFor('/media/queue').map(c => c.label)).toEqual(['Content', 'Media library', 'Image queue'])
    expect(crumbsFor('/images/generate').at(-1)).toEqual({ label: 'Generate images' })
  })
  it('falls back to one crumb for an unknown path', () => {
    expect(crumbsFor('/nope')).toHaveLength(1)
  })
})
