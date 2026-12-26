import {describe,it,expect} from 'vitest'
import type {ContentItem} from '@/models/content'
import {createPreviewPublisher,parityId,toParityDish} from './parityCatalogue'
import {validDish} from './paritySchema'
const base = {id:'parity-rice',kind:'recipe',status:'published',author:'Private',createdAt:'',updatedAt:'',payload:{id:'parity-rice',title:'Rice',description:'Rice bowl',image:'/img/figma-2026-10/c2e3f',time:'10 min',difficulty:'Easy',category:'lunch',calories:420,protein:12,carbs:0,fat:0,ingredients:['Rice'],steps:['Serve.'],filterTags:[]},parityUnknownNutrition:['carbs']} satisfies ContentItem
describe('local catalogue',()=>{
  it('only exports synthetic published food records',()=>{
    for(const status of ['in_review','draft','unpublished','approved'] as const) expect(toParityDish({...base,status})).toBeNull()
    expect(toParityDish({...base,id:'private-dish'})).toBeNull()
    expect(parityId('parity-../../test')).toBe(false)
  })
  it('emits known zeros, unknown/null, selected image and explicit content only',()=>{
    const dto=toParityDish(base)!
    expect(validDish(dto)).toBe(true);expect(dto.nutrition).toEqual({calories:420,proteinG:12,carbsG:null,fatG:0});expect(dto.imageUrl).toContain('c2e3f-1024.webp');expect(dto).not.toHaveProperty('author')
    expect(toParityDish({...base,payload:{...base.payload,image:'data:image/png;base64,private'}})?.imageUrl).toBeNull()
  })
  it('keeps Fast Hack ordering distinct from recipe steps',()=>{
    const hack={...base,kind:'hack',payload:{...base.payload,restaurant:'QA Kitchen',orderScript:['Ask for rice.']}} as unknown as ContentItem
    expect(toParityDish(hack)).toMatchObject({kind:'hack',restaurant:'QA Kitchen',steps:[],order:['Ask for rice.']})
  })
  it('does not accept unrelated fields, malformed readings, unpublished records or private image routes',()=>{
    const dto=toParityDish(base)!
    for(const bad of [{...dto,privateNote:'x'},{...dto,nutrition:{...dto.nutrition,fatG:-1}},{...dto,status:'draft'},{...dto,imageUrl:'http://127.0.0.1:5294/private'}]) expect(validDish(bad)).toBe(false)
  })
  it('preserves local decision on sync failure; retry has a fresh sending→synced receipt',async()=>{
    let fail=true;const publisher=createPreviewPublisher(async()=>{if(fail)throw Error()})
    const update={op:'upsert' as const,item:toParityDish(base)!}
    const first=publisher.send(update);expect(publisher.read(base.id)).toBe('sending');await first;expect(publisher.read(base.id)).toBe('failed')
    fail=false;await publisher.send(update);expect(publisher.read(base.id)).toBe('synced')
  })
  it('stale requests cannot overwrite newer lifecycle decisions',async()=>{
    const seen:string[]=[]; const p=createPreviewPublisher(async m=>{seen.push(m.op)})
    const one=p.send({op:'upsert',item:toParityDish(base)!});const two=p.send({op:'withdraw',id:base.id})
    await Promise.all([one,two]);expect(seen).toEqual(['withdraw']);expect(p.read(base.id)).toBe('synced')
  })
})
