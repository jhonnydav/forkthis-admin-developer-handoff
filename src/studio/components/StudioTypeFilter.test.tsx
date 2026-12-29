import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect,test,vi } from 'vitest'
import WorkspaceOverview from './WorkspaceOverview'
import LibraryView from './LibraryView'
import type { ConsumerCard, LibraryItem } from '../types'

const card=(title:string,kind:'recipe'|'food_hack',calories:number,protein:number,verified:boolean):ConsumerCard=>({
  id:title,card_type:kind,title,subtitle:'',chain_or_prep:'',image_url:'',dietary_tags:[],steps:['One instruction'],
  ingredients:verified?[{id:'one',name:'Known',grams:10,unit_label:'10g',calories,protein_g:protein,carbs_g:0,fat_g:0,fiber_g:0,source:'manual'}]:[],
  totals:{calories,protein_g:protein,carbs_g:0,fat_g:0,fiber_g:0},
})
const props={libraryCount:0,onOpenLibrary:vi.fn(),onEditCard:vi.fn(),onDeleteCard:vi.fn(),onToast:vi.fn()}
test('workspace filters remain hidden until needed and averages exclude unknown placeholder zero',async()=>{
  const user=userEvent.setup()
  render(<WorkspaceOverview {...props} cards={[card('Known meal','recipe',300,30,true),card('Explicit zero','recipe',0,0,true),card('Unknown macros','food_hack',0,0,false)]}/>)
  expect(screen.getByText('150',{exact:true})).toBeInTheDocument()
  expect(screen.getByText('15g',{exact:true})).toBeInTheDocument()
  expect(screen.getByText(/Nutrition not calculated/)).toBeInTheDocument()
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Filter food cards'}))
  const dialog=screen.getByRole('dialog',{name:'Filter food cards'})
  await user.click(within(dialog).getByRole('radio',{name:/Fast-Food Hacks/}))
  await user.click(within(dialog).getByRole('button',{name:'Done'}))
  expect(screen.getByText('Unknown macros')).toBeInTheDocument()
  expect(screen.queryByText('Known meal')).not.toBeInTheDocument()
  expect(screen.getByRole('button',{name:/Filter food cards.*1 active/})).toHaveFocus()
})
test('library type filtering preserves existing assets and distinguishes empty results from empty library', async()=>{
  const user=userEvent.setup()
  const items=[{id:'asset',item_name:'Library photo',assignment_type:'recipe',image_url:'/x',category:'plate',created_at:'2026-12-26'}] as LibraryItem[]
  render(<LibraryView items={items} onEditInStudio={vi.fn()} onDelete={vi.fn()}/>)
  expect(screen.getByText('Library photo')).toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Filter library'}))
  const modal=screen.getByRole('dialog',{name:'Filter library'})
  await user.click(within(modal).getByRole('radio',{name:/Food Hacks/}))
  await user.click(within(modal).getByRole('button',{name:'Done'}))
  expect(screen.getByText('No assets match this filter')).toBeInTheDocument()
  expect(screen.queryByText('Library photo')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:/Filter library.*1 active/}))
  await user.click(within(screen.getByRole('dialog',{name:'Filter library'})).getByRole('button',{name:'Clear'}))
  await user.click(within(screen.getByRole('dialog',{name:'Filter library'})).getByRole('button',{name:'Done'}))
  expect(screen.getByText('Library photo')).toBeInTheDocument()
})

test('library food assets retain full text while titles use one line and notes use two', () => {
  const title = 'Extra long grilled chicken and roasted vegetable bowl with fresh herbs'
  const notes = 'A lengthy note describing the plate and its style in enough detail to extend over several lines.'
  const item = {id:'long-asset',item_name:title,assignment_type:'recipe',image_url:'/x',category:'plate',created_at:'2026-12-26',notes} as LibraryItem
  render(<LibraryView items={[item]} onEditInStudio={vi.fn()} onDelete={vi.fn()}/>)
  expect(screen.getByRole('heading',{name:title})).toHaveClass('truncate')
  expect(screen.getByRole('heading',{name:title})).toHaveAttribute('title',title)
  expect(screen.getByText(notes)).toHaveClass('line-clamp-2')
  expect(screen.getByText(notes)).toHaveAttribute('title',notes)
})

test('quality filters distinguish incomplete content from not-reviewed content and preserve row actions',async()=>{
  const user=userEvent.setup()
  const complete={...card('Complete but unreviewed','recipe',300,30,true),subtitle:'Known dish',image_url:'/demo.png',totals:{calories:120,protein_g:30,carbs_g:0,fat_g:0,fiber_g:0}}
  const incomplete={...card('Missing macro data','food_hack',0,0,false),subtitle:'Unknown nutrition',image_url:'/demo.png'}
  const onEditCard=vi.fn(),onDeleteCard=vi.fn()
  render(<WorkspaceOverview {...props} cards={[complete,incomplete]} onEditCard={onEditCard} onDeleteCard={onDeleteCard}/>)
  expect(within(screen.getByRole('row',{name:/Complete but unreviewed/})).getByText('Not reviewed')).toBeInTheDocument()
  expect(within(screen.getByRole('row',{name:/Missing macro data/})).getByText('Needs attention')).toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:/1 Needs attention/}))
  expect(screen.queryByRole('row',{name:/Complete but unreviewed/})).not.toBeInTheDocument()
  const row=screen.getByRole('row',{name:/Missing macro data/})
  await user.click(within(row).getByRole('button',{name:'More actions for Missing macro data'}))
  expect(within(row).getByRole('button',{name:'Export Missing macro data JSON'})).toBeInTheDocument()
  await user.click(within(row).getByRole('button',{name:'Edit'}))
  expect(onEditCard).toHaveBeenCalledWith(incomplete)
  expect(onDeleteCard).not.toHaveBeenCalled()
})
