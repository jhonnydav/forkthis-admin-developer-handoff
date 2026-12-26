import {render,screen,fireEvent} from '@testing-library/react'
import {expect,it,vi} from 'vitest'
import {ConnectedFeedbackInbox} from './ConnectedFeedbackInbox'
import {feedbackApi} from '@/lib/feedbackContract'
it('loads feedback, reflects consent revocation conflict, refreshes without exposing stale contact',async()=>{
 let consent=true,fail=true
 const n=()=>({feedbackId:'one',message:'Improve recipe copy',category:'content',status:'new',followUp:{consent,contactEmail:'qa@example.invalid'}})
 const request=vi.fn(async(path:string,o:{method:string})=>{
   if(fail){fail=false;throw {status:503}}
   if(o.method==='PATCH'){consent=false;throw {code:'NO_FOLLOW_UP_CONSENT',status:409}}
   return {success:true,data:path==='/api/admin/feedback'?[n()]:n()}
 })
 render(<ConnectedFeedbackInbox gateway={feedbackApi(request)} />)
 fireEvent.click(await screen.findByRole('button',{name:'Retry inbox'})); fireEvent.click(await screen.findByRole('button',{name:/Improve recipe copy/}))
 expect(await screen.findByText('qa@example.invalid')).toBeVisible()
 fireEvent.change(screen.getByRole('textbox',{name:'Internal notes'}),{target:{value:'Test review'}});fireEvent.click(screen.getByRole('button',{name:'Save changes'}))
 expect(await screen.findByRole('alert')).toHaveTextContent('Contact permission is no longer available')
 expect(screen.queryByText('qa@example.invalid')).not.toBeInTheDocument()
 fireEvent.click(screen.getByRole('button',{name:'Refresh feedback'}))
 expect(await screen.findByText('No permission to contact this person.')).toBeVisible()
})
