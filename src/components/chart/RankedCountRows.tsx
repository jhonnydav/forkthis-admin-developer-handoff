import type { Slice } from '@/lib/metrics/window'
import { Button } from '@/components/ui'
import { fmtCount } from './primitives'
import { plural } from '@/lib/plain'

/** Selectable, compact count ranking without progress-like tracks. All values
 * and the matching list total remain explicit; every row is actionable. */
export function RankedCountRows({rows,label,unit,onSelect,selected,scaleRows=rows}:{rows:Slice[];label:string;unit:{singular:string;plural:string};onSelect:(row:Slice)=>void;selected?:string;scaleRows?:Slice[]}) {
  const total=scaleRows.reduce((sum,row)=>sum+row.value,0)
  return <div className="min-w-0">
    <ol aria-label={label} className="divide-y divide-border-divider">
      {rows.map((row,index)=><li key={row.label} className="min-w-0">
        <Button variant="plain" aria-label={`${row.label}, ${plural(row.value,unit.singular,unit.plural)}`} aria-pressed={selected===undefined?undefined:selected===row.label} onClick={()=>onSelect(row)}
          className={`grid min-h-11 w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-2 text-left text-xs hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus ${selected===row.label?'bg-primary-soft text-primary':'text-brand-navy'}`}>
          <span aria-hidden className="tabular-nums text-text-secondary">{index+1}</span>
          <span className="min-w-0 break-words font-medium">{row.label}</span>
          <span className="shrink-0 text-right font-semibold tabular-nums">{fmtCount(row.value)}</span>
        </Button>
      </li>)}
    </ol>
    {total>0&&<p className="mt-2 text-right text-xs tabular-nums text-text-secondary">{fmtCount(total)} total {unit.plural}</p>}
  </div>
}
