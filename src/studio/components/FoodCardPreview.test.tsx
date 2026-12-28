import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import FoodCardPreview from './FoodCardPreview'
const base = {cardType:'recipe' as const,title:'Sample dish',description:'',chainOrPrep:'',tags:[],totals:{calories:0,protein_g:0,carbs_g:0,fat_g:0},ingredients:[],steps:[]}

describe('live card photo',()=>{
  it('uses the entire stable square canvas without cropping or stretching',()=>{
    const {container}=render(<FoodCardPreview {...base} imageSrc="/square.webp" />)
    const frame=container.querySelector('[data-preview-image-frame]')!
    expect(frame).toHaveClass('aspect-square','w-full','bg-[#F7F7F7]')
    const photo=screen.getByRole('img',{name:'Sample dish'})
    expect(photo).toHaveClass('h-full','w-full','object-contain','object-center')
  })
  it('keeps an accessible fallback and recovers when the selection changes',()=>{
    const {rerender}=render(<FoodCardPreview {...base} imageSrc="" />)
    expect(screen.getByRole('img',{name:'No dish photo selected'})).toBeInTheDocument()
    rerender(<FoodCardPreview {...base} imageSrc="/failed.webp" />)
    fireEvent.error(screen.getByRole('img',{name:'Sample dish'}))
    expect(screen.getByRole('img',{name:'Dish photo unavailable'})).toBeInTheDocument()
    rerender(<FoodCardPreview {...base} imageSrc="/new.webp" />)
    expect(screen.getByRole('img',{name:'Sample dish'})).toHaveAttribute('src','/new.webp')
  })
})

describe('food card text limits', () => {
  it('keeps the complete accessible title and description while capping their visual line count', () => {
    const title = 'Extra long grilled chicken grain bowl with roasted vegetables and crispy toppings'
    const description = 'A long food description with a second sentence and plenty of additional details for the full dish.'
    render(<FoodCardPreview {...base} title={title} description={description} imageSrc="" />)
    const heading = screen.getByRole('heading', { name: title })
    expect(heading).toHaveClass('truncate')
    expect(heading).toHaveAttribute('title', title)
    const subtext = screen.getByText(description)
    expect(subtext).toHaveClass('line-clamp-2')
    expect(subtext).toHaveAttribute('title', description)
  })
})
