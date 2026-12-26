import {expect,it,vi} from 'vitest'
import {feedbackApi,feedbackError,payload} from './feedbackContract'
const note={feedbackId:'opaque/id',category:'content',message:'Recipe image suggestion',status:'new',followUp:{consent:false,contactEmail:'should-not-surface@example.invalid',contactPhone:'unavailable'},adminNotes:'Internal only',rating:null,platform:'ios'}
const envelope=(data:unknown)=>({success:true,message:'Acknowledged.',data})
it('uses the verified response envelope and omits contact details without affirmative consent',async()=>{
 const request=vi.fn().mockResolvedValue(envelope(note)),api=feedbackApi(request)
 const receipt=await api.send({category:'content',message:'  Recipe image suggestion  ',contactEmail:'never@example.invalid', screen:'feedback'})
 expect(request).toHaveBeenCalledWith('/api/feedback',{method:'POST',headers:{'X-Platform':'web'},body:{category:'content',message:note.message,followUpConsent:false,screen:'feedback'}})
 expect(receipt).not.toHaveProperty('adminNotes');expect(receipt).not.toHaveProperty('contactEmail');expect(receipt.rating).toBeNull()
 await api.withdraw(note.feedbackId);expect(request.mock.lastCall?.[0]).toBe('/api/feedback/opaque%2Fid/follow-up')
 request.mockResolvedValue(envelope([note]));expect((await api.mine())[0].id).toBe('opaque/id')
 request.mockResolvedValue(envelope({items:[note]}));await expect(api.mine()).rejects.toThrow('UNCONFIRMED_RESPONSE')
 request.mockResolvedValue({success:false,data:note});await expect(api.send({message:'Test'})).rejects.toThrow()
})
it('preserves state semantics and never emits a follow-up request without consent',async()=>{
 const request=vi.fn().mockResolvedValue(envelope([note])),api=feedbackApi(request),[admin]=await api.inbox()
 expect(admin.contactEmail).toBeNull();expect(admin.adminNotes).toBe('Internal only');request.mockClear()
 await expect(api.update(admin,{status:'followed_up'})).rejects.toThrow('NO_FOLLOW_UP_CONSENT');expect(request).not.toHaveBeenCalled()
 request.mockResolvedValue(envelope({...note,status:'closed'}));expect((await api.update(admin,{status:'closed',adminNotes:null})).status).toBe('closed')
 expect(feedbackError({status:409,code:'NO_FOLLOW_UP_CONSENT'})).toContain('permission');expect(feedbackError({status:401})).toContain('Sign in')
})
it('supports all categories, opt-in and clean bounded optional fields without inventing zeros',()=>{
 for(const category of ['bug','idea','praise','content','other'] as const)expect(payload({category,message:'yes'}).category).toBe(category)
 expect(payload({message:'  '+ 'x'.repeat(2000)+' ',rating:5,followUpConsent:true,contactEmail:' test@example.invalid '})).toMatchObject({rating:5,contactEmail:'test@example.invalid'})
 for(const input of [{message:' '},{message:'x'.repeat(2001)},{message:'x',rating:0},{message:'x',rating:6},{message:'x',screen:'x'.repeat(101)},{message:'x',appVersion:'x'.repeat(41)}])expect(()=>payload(input)).toThrow()
})
