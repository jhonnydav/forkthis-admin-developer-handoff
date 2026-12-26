import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import {isQaAuthoring,setQaAuthoring} from '@/lib/parityAuthoring'
import {makeParityFixture} from '@/lib/parityFixtures'
import { LiveMessage } from '@/components/ui'
import { dispatchContent, getContentItems } from '@/state/contentStore'
import { getRole } from '@/state/session'
import { parityRoute } from '@/lib/parityCatalogue'

/** Developer fixture maker. Synthetic data only, no imported Admin/user records.
 * Starting a fresh run never resets or withdraws an earlier published fixture. */
export function LocalParity() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [authoring,setAuthoring]=useState(isQaAuthoring)
  const [problem, setProblem] = useState('')
  const start = async (kind:'recipe'|'hack') => {
    if (busy || getRole() !== 'admin') return
    setBusy(true); setProblem('')
    try {
      const feed = await fetch(parityRoute,{credentials:'omit',cache:'no-store'})
      if (!feed.ok) throw Error()
      const dto=await feed.json()
      if (dto.schemaVersion!==1 || !Array.isArray(dto.items)) throw Error()
      const base = kind==='recipe' ? 'parity-bowl' : 'parity-citrus-hack'
      const fresh = kind==='recipe' || dto.items.some((i:{id:string})=>i.id===base) || getContentItems().some(i=>i.id===base)
      const key = fresh ? crypto.randomUUID().slice(0,8) : ''
      const id = key ? base+'-'+key : base
      const item=makeParityFixture(kind,id,key ? ' '+key : '')
      dispatchContent({type:'save',item}); dispatchContent({type:'submit',id})
      navigate('/review/'+id)
    } catch {setProblem('The local catalogue is unavailable. Start the creation-review preview and try again.')}
    finally {setBusy(false)}
  }
  return <section className="mx-auto max-w-xl rounded-2xl bg-surface-card p-6 shadow-raised">
    <p className="text-sm font-semibold text-text-secondary">Local preview only</p>
    <h1 className="mt-2 text-2xl font-bold text-brand-navy">Test a catalogue publication</h1>
    <p className="my-4 text-sm text-text-secondary">Choose a test dish to send to Review. It won’t appear in the connected preview apps until you approve it and then select Publish. Your existing records won’t change.</p>
    <div className="flex flex-wrap gap-2"><Button onClick={()=>start('recipe')} disabled={busy}>Create test recipe</Button>
      <Button variant="secondary" onClick={()=>start('hack')} disabled={busy}>Create test Fast Hack</Button></div>
    <section className="mt-6 border-t border-border-divider pt-4">
      <h2 className="font-bold text-brand-navy">Try a dish you create</h2>
      <p className="my-2 text-sm text-text-secondary">Enable this for test content only. Create a new recipe or Fast Hack, then opt that individual dish in on Review before publishing. Nothing in your existing library is shared.</p>
      <Button variant="secondary" onClick={()=>{setQaAuthoring(!authoring);setAuthoring(isQaAuthoring());if(!authoring && isQaAuthoring())navigate('/content?create=1')}}>{authoring ? 'End QA authoring' : 'Start QA authoring'}</Button>
    </section>
    {problem && <LiveMessage role="alert" className="mt-3 text-sm">{problem}</LiveMessage>}
  </section>
}
