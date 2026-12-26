import { Input } from "@/components/ui/Field";
import { useId, useRef, useState } from 'react'

const KEY='forkthis-admin-review-tag-library-v1'
export const cleanTag=(raw:string)=>raw.normalize('NFKC').trim().replace(/\s+/gu,' ')
const key=(s:string)=>cleanTag(s).toLowerCase()
export const uniqueTags=(tags:string[])=>tags.reduce<string[]>((acc,value)=>{const label=cleanTag(value);if(label&&!acc.some(s=>key(s)===key(label)))acc.push(label);return acc},[])
function readLibrary():string[]{
  const raw=localStorage.getItem(KEY);if(raw===null)return []
  const v:unknown=JSON.parse(raw);if(!Array.isArray(v)||v.some(s=>typeof s!=='string'))throw new Error('The saved tag library could not be read.')
  return uniqueTags(v)
}
const button='min-h-10 rounded-full border border-border-default px-3 py-1 text-sm font-semibold text-brand-navy'
export function AdminTags({selected,onChange,known=[]}:{selected:string[];onChange:(tags:string[])=>void;known?:string[]}){
  const [recents,setRecents]=useState<string[]>(()=>{try{return readLibrary()}catch{return []}})
  const [text,setText]=useState(''),[note,setNote]=useState(''),[open,setOpen]=useState(false)
  const id=useId(),field=useRef<HTMLInputElement>(null)
  const options=uniqueTags([...recents,...known,...selected])
  const matches=options.filter(s=>!selected.some(v=>key(v)===key(s))&&key(s).includes(key(text))).slice(0,8)
  const add=(raw:string)=>{
    const label=cleanTag(raw);if(!label){setNote('Enter a tag first.');return}if(label.length>50 || /[\u0000-\u001f\u007f]/u.test(label)){setNote('Use 1–50 visible characters.');return}
    if(selected.some(s=>key(s)===key(label))){setNote('That tag is already selected.');return}
    const canonical=options.find(s=>key(s)===key(label))??label
    try {const saved=uniqueTags([...readLibrary(),canonical]);localStorage.setItem(KEY,JSON.stringify(saved));setRecents(saved);setNote('Added '+canonical+'.')}
    catch {setNote('Added to this draft only. The local tag library could not be updated.')}
    onChange([...selected,canonical]);setText('');setOpen(false);field.current?.focus()
  }
  return <section aria-labelledby={id+'-heading'} className="space-y-1.5 md:col-span-2"><h3 id={id+'-heading'} className="text-sm font-bold text-brand-navy">Tags</h3>
    <div className="flex gap-2"><label className="min-w-0 flex-1"><span className="sr-only">Search or create a tag</span><Input ref={field} value={text} onChange={e=>{setText(e.target.value);setOpen(true);setNote('')}} aria-controls={id+'-options'} className="h-10 w-full rounded-lg border border-border-strong px-3 text-sm" placeholder="Search or create a tag" onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();add(text)}else if(e.key==='Escape'){setOpen(false)}}}/></label>
    <button type="button" className={button} onClick={()=>add(text)}>Add Tag</button></div>
    <p className="text-xs text-text-secondary">Choose or create your own tags. None are added automatically.</p>
    {selected.length>0&&<ul aria-label="Selected tags" className="flex flex-wrap gap-2">{selected.map(tag=><li key={key(tag)}><button type="button" className="rounded-full bg-primary-soft px-3 py-2 text-sm font-semibold text-primary" aria-label={'Remove '+tag} onClick={()=>{onChange(selected.filter(s=>key(s)!==key(tag)));setNote('Removed '+tag+'.');field.current?.focus()}}>{tag} ×</button></li>)}</ul>}
    <button type="button" aria-expanded={open} aria-controls={id+'-options'} onClick={()=>setOpen(!open)} className="text-xs font-semibold text-primary underline">{open?'Hide saved tags':'Browse saved tags'}</button>
    <div id={id+'-options'} hidden={!open}><p className="text-xs text-text-secondary">{matches.length?'Existing tags':text.trim()?'No matching saved tags. Add Tag creates your entry.':'No other saved tags yet.'}</p><div className="mt-1 flex flex-wrap gap-1">{matches.map(tag=><button type="button" className={button} key={key(tag)} onClick={()=>add(tag)}>Select {tag}</button>)}</div></div>
    <p role="status" className="text-xs text-text-secondary">{note}</p>
  </section>
}
