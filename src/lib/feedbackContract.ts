/** Core DEV feedback contract. The caller supplies its authenticated request;
 * no credentials, base URL, automatic retry or mail delivery are configured here. */
export const categoryLabels = { bug:'Problem', idea:'Idea', content:'Recipes & hacks', praise:'Praise', other:'General' } as const
export const statusLabels = { new:'New', reviewed:'Reviewed', followed_up:'Followed up', closed:'Closed' } as const
export type CategoryKey = keyof typeof categoryLabels
export type StatusKey = keyof typeof statusLabels
export type Request = (path:string, options:{ method:'GET'|'POST'|'PATCH'; headers:Record<string,string>; body?:unknown })=>Promise<unknown>
export type FeedbackNote = { id:string; category:CategoryKey; message:string; status:StatusKey; consent:boolean; consentedAt:string|null; withdrawnAt:string|null; rating:number|null; screen:string|null; appVersion:string|null; platform:string; createdAt:string; updatedAt:string; followedUpAt:string|null }
export type FeedbackDetails = FeedbackNote & { adminNotes:string|null; contactEmail:string|null; contactPhone:string|null }
type Form = {message:string; category?:CategoryKey; rating?:number; screen?:string; appVersion?:string; followUpConsent?:boolean; contactEmail?:string; contactPhone?:string }
const obj=(x:unknown):Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{}
const str=(x:unknown)=>typeof x==='string'?x:null
function unpack(raw:unknown) {const r=obj(raw); if(r.success===false)throw Object.assign(Error('FEEDBACK_REQUEST_FAILED'),{code:str(r.code),status:r.statusCode}); if(r.success!==true||r.data==null)throw Error('UNCONFIRMED_RESPONSE'); return r.data}
export function payload(form:Form) {
 const message=form.message.trim(); if(!message||message.length>2000) throw Error('INVALID_MESSAGE')
 if(form.category && !Object.hasOwn(categoryLabels,form.category))throw Error('INVALID_CATEGORY')
 if(form.rating!==undefined&&(!Number.isInteger(form.rating)||form.rating<1||form.rating>5))throw Error('INVALID_RATING')
 if((form.screen?.length??0)>100||(form.appVersion?.length??0)>40)throw Error('INVALID_CONTEXT')
 return { message, category:form.category??'other', followUpConsent:form.followUpConsent===true,
   ...(form.rating===undefined?{}:{rating:form.rating}), ...(form.screen?{screen:form.screen}:{}), ...(form.appVersion?{appVersion:form.appVersion}:{}),
   ...(form.followUpConsent&&form.contactEmail?.trim()?{contactEmail:form.contactEmail.trim()}:{}), ...(form.followUpConsent&&form.contactPhone?.trim()?{contactPhone:form.contactPhone.trim()}:{}) }
}
export function decodeNote(raw:unknown):FeedbackNote {
 const r=obj(raw), f=obj(r.followUp)
 if(typeof r.feedbackId!=='string'||!r.feedbackId || typeof r.message!=='string'||!Object.hasOwn(categoryLabels,String(r.category))||!Object.hasOwn(statusLabels,String(r.status))||typeof f.consent!=='boolean')throw Error('UNCONFIRMED_RESPONSE')
 return {id:r.feedbackId,category:r.category as CategoryKey, message:r.message, status:r.status as StatusKey,consent:f.consent,consentedAt:str(f.consentedAt),withdrawnAt:str(f.withdrawnAt),rating:typeof r.rating==='number'?r.rating:null,screen:str(r.screen),appVersion:str(r.appVersion), platform:str(r.platform)??'Unknown',createdAt:str(r.createdAt)??'',updatedAt:str(r.updatedAt)??'',followedUpAt:str(r.followedUpAt)}
}
function decodeAdmin(raw:unknown):FeedbackDetails {const n=decodeNote(raw),r=obj(raw),f=obj(r.followUp);return {...n,adminNotes:str(r.adminNotes),contactEmail:n.consent?str(f.contactEmail):null,contactPhone:n.consent?str(f.contactPhone):null}}
export const feedbackError = (error:unknown) => {
 const e=obj(error), b=obj(e.body??e.data), code=String(e.code??b.code??(error instanceof Error?error.message:''))
 if(code.includes('NO_FOLLOW_UP_CONSENT'))return 'Contact permission is no longer available. Refresh this feedback before trying another action.'
 if(code.includes('CONTACT_REQUIRED'))return 'Add a contact email or turn off follow-up and try again.'
 if(code.includes('CONTACT_NOT_ALLOWED'))return 'Contact details require permission. Turn off follow-up to submit without contact details.'
 if(e.status===401)return 'Sign in again before trying this action.'
 if(e.status===403)return 'You do not have permission for this action.'
 if(e.status===404)return 'This feedback is no longer available.'
 if(e.status===429)return 'Please wait a moment before trying again.'
 return 'The change was not confirmed. Check the latest feedback before trying again.'
}
export function feedbackApi(request:Request) {
 const call=async(path:string,method:'GET'|'POST'|'PATCH',body?:unknown)=>unpack(await request(path,{method,headers:{'X-Platform':'web'},...(body===undefined?{}:{body})}))
 const list=<T>(d:unknown,decode:(r:unknown)=>T)=>{if(!Array.isArray(d))throw Error('UNCONFIRMED_RESPONSE');return d.map(decode)}
 const detail=(id:string)=>'/api/admin/feedback/'+encodeURIComponent(id)
 return {
  send:async(form:Form)=>decodeNote(await call('/api/feedback','POST',payload(form))),
  mine:async()=>list(await call('/api/feedback','GET'),decodeNote),
  withdraw:async(id:string)=>decodeNote(await call('/api/feedback/'+encodeURIComponent(id)+'/follow-up','PATCH',{followUpConsent:false})),
  inbox:async()=>list(await call('/api/admin/feedback','GET'),decodeAdmin),
  detail:async(id:string)=>decodeAdmin(await call(detail(id),'GET')),
  update:async(note:FeedbackDetails,input:{status?:StatusKey;adminNotes?:string|null})=>{
    if(input.status==='followed_up'&&!note.consent)throw Error('NO_FOLLOW_UP_CONSENT')
    if((input.adminNotes?.length??0)>2000)throw Error('INVALID_NOTES')
    return decodeAdmin(await call(detail(note.id),'PATCH',input))
  },
 }
}
export type FeedbackGateway = ReturnType<typeof feedbackApi>
