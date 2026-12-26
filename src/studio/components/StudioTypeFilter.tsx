import { useId, useState } from 'react'
import { Badge, Button, Chip, Dialog } from '@/components/ui'

export function StudioTypeFilter<T extends string>({title,options,value,onChange,all}:{
  title:string;options:readonly {id:T;label:string;count?:number}[];value:T;onChange:(value:T)=>void;all:T
}) {
  const titleId=useId()
  const [open,setOpen]=useState(false)
  const active=value!==all
  return <>
    <Button variant="secondary" icon="filter" className="min-h-10" aria-label={title+(active?" (1 active)":"")} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)} title={active?options.find(option=>option.id===value)?.label:undefined}>
      Filters{active&&<Badge variant="count">1</Badge>}
    </Button>
    <Dialog open={open} aria-labelledby={titleId} onDismiss={()=>setOpen(false)} className="max-w-[28rem] p-0">
      <header className="flex items-start justify-between gap-2 border-b border-border-divider p-4 sm:p-5"><div><h2 id={titleId} className="text-xl font-bold text-brand-navy">{title}</h2><p className="mt-1 text-xs text-text-secondary">Choose what to show. Changes apply immediately.</p></div><Button variant="ghost" icon="close" className="size-11 min-h-11 p-0" aria-label="Close filters" onClick={()=>setOpen(false)}/></header>
      <div role="radiogroup" aria-label="Content type" className="flex flex-wrap gap-2 p-4 sm:p-5" onKeyDown={event=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return
        const options=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
        const index=options.indexOf(document.activeElement as HTMLButtonElement)
        if(index<0||!options.length)return
        const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(['ArrowRight','ArrowDown'].includes(event.key)?1:options.length-1))%options.length
        event.preventDefault();options[next]?.focus();options[next]?.click()
      }}>{options.map(option=><Chip key={option.id} radio count={option.count} selected={value===option.id} onClick={()=>onChange(option.id)}>{option.label}</Chip>)}</div>
      <footer className="flex items-center justify-between border-t border-border-divider p-4 sm:p-5"><Button variant="ghost" className="min-h-11" disabled={!active} onClick={()=>onChange(all)}>Clear</Button><Button className="min-h-11" onClick={()=>setOpen(false)}>Done</Button></footer>
    </Dialog>
  </>
}
