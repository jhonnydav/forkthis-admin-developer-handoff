import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { beforeEach,expect,test } from 'vitest'
import { AdminShell } from './AdminShell'
import { ContentWorkspace } from './ContentWorkspace'
import { ReviewQueue } from '@/screens/ReviewQueue'
import { resetContentStoreForTests } from '@/state/contentStore'
import { setRole } from '@/state/session'
import { initialContentItems } from '@/lib/hydrate'

const first=initialContentItems()[0]
function mount(path:string) {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route element={<AdminShell/>}><Route element={<ContentWorkspace/>}><Route path="/content" element={<p>Content library view</p>}/><Route path="/review" element={<ReviewQueue/>}/><Route path="/review/:id" element={<p>Review detail view</p>}/></Route></Route></Routes></MemoryRouter>)
}

beforeEach(()=>{
  resetContentStoreForTests([{...first,id:'pending',status:'in_review'}])
  setRole('admin')
})
test('content review tab replaces standalone sidebar entry and opens the existing queue',async()=>{
  mount('/content')
  const rail=within(screen.getByRole('navigation',{name:'Primary navigation'}))
  expect(rail.queryByRole('link',{name:'Review'})).not.toBeInTheDocument()
  const workspace=within(screen.getByRole('navigation',{name:'Content workspace'}))
  const tab=workspace.getByRole('link',{name:/Review queue, 1 waiting/})
  expect(tab).toHaveAttribute('href','/review')
  expect(workspace.getByRole('link',{name:'Content library'})).toHaveAttribute('aria-current','page')
  await userEvent.click(tab)
  expect(tab).toHaveAttribute('aria-current','page')
  expect(rail.getByRole('link',{name:'Content'})).toHaveAttribute('aria-current','page')
  expect(screen.getByRole('list',{name:'Items in review'})).toBeInTheDocument()
})
test('a direct review item link keeps content active and queue navigation for an editor',async()=>{
  setRole('editor')
  mount('/review/pending')
  expect(screen.getByText('Review detail view')).toBeInTheDocument()
  const rail=within(screen.getByRole('navigation',{name:'Primary navigation'}))
  expect(rail.getByRole('link',{name:'Content'})).toHaveAttribute('aria-current','page')
  const workspace=within(screen.getByRole('navigation',{name:'Content workspace'}))
  expect(workspace.getByRole('link',{name:/Review queue/})).toHaveAttribute('aria-current','page')
  await userEvent.click(workspace.getByRole('link',{name:'Content library'}))
  expect(screen.getByText('Content library view')).toBeInTheDocument()
})
