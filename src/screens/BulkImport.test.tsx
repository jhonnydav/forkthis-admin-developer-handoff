import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { BulkImport } from './BulkImport'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetIngestionStoreForTests } from '@/state/ingestionStore'
import { setRole } from '@/state/session'
import type { ImportJob } from '@/models/ingestion'

const job: ImportJob = {
  id:'two-items', fileName:'Kitchen notes.pdf', realFile:true, kind:'recipe', status:'extracted',
  createdAt:'2026-12-14T10:00:00Z', updatedAt:'2026-12-14T10:00:00Z', extractedFields:[], committedItemIds:[], pageCount:2,
  candidates: ['Tomato soup', ''].map((title, index) => ({ id:'item-'+index, selected:true, sourcePage:index+1,
    sourceText:'Tomatoes; simmer for 20 minutes.', fields:[{ field:'title',value:title,confidence:title?1:.4 },{ field:'ingredients',value:'Tomatoes',confidence:1 }] }))
}
beforeEach(() => {
  setRole('admin')
  resetContentStoreForTests([])
  resetIngestionStoreForTests([structuredClone(job)])
})
describe('Bulk import review', () => {
  it('opens review next to the queue, requires titles and links every saved draft', async () => {
    const user=userEvent.setup()
    render(<MemoryRouter><BulkImport /></MemoryRouter>)
    await user.click(screen.getByRole('button', { name:'Review' }))
    const dialog=await screen.findByRole('dialog', { name:'Review Kitchen notes.pdf' })
    const review=within(dialog)
    expect(review.getByRole('button', { name:'Create 2 drafts' })).toBeDisabled()
    await user.click(review.getByText('Item 2', { exact:false, selector:'summary' }))
    await user.type(review.getAllByRole('textbox', { name:/Dish name/ })[1], 'Carrot salad')
    await user.click(review.getByRole('button', { name:'Create 2 drafts' }))
    expect(await screen.findByRole('status')).toHaveTextContent('2 drafts created')
    expect(screen.queryByRole('dialog')).toBeNull()
    const items=getContentItems()
    expect(items.every(item => item.status === 'draft' && item.sourceJobId === job.id)).toBe(true)
    await user.click(screen.getByText('Open 2 drafts', { exact:true }))
    for (const item of items) expect(screen.getByRole('link', { name:item.kind === 'recipe' ? item.payload.title : '' })).toHaveAttribute('href','/create/recipes/'+item.id)
  })
})
