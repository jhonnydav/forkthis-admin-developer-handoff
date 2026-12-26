import { describe, expect, it } from 'vitest'
// @ts-expect-error Node builtins are available in Vitest, not the browser app program.
import { readdirSync, readFileSync } from 'node:fs'
// @ts-expect-error Node builtins are available in Vitest, not the browser app program.
import { join, relative } from 'node:path'

// @ts-expect-error Node builtins are available in Vitest, not the browser app program.
import { cwd } from 'node:process'
const root=join(cwd(),'src')
const allowed = /(?:^|\/)(?:chart\/|Overview\.tsx$|ContentPerformance\.tsx$|FeedbackInbox\.tsx$|DesignSystem\.tsx$)/
const paths=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap((entry:{name:string;isDirectory():boolean})=>{
  const path=join(dir,entry.name)
  return entry.isDirectory()?paths(path):/\.tsx?$/.test(entry.name)&&!entry.name.includes('.test.')?[path]:[]
})

describe('chart-only teal palette boundary',()=>{
  it('does not reintroduce a legacy dark teal UI accent or use metric teal outside scoped graphics',()=>{
    const issues:string[]=[]
    for(const dir of ['components','screens','layout','studio'])for(const path of paths(join(root,dir))){
      const name=relative(root,path)
      // External logo colors are not theme tokens; keep recognizable marks.
      if(/(?:BrandLogos|RestaurantLogo)\.tsx$/.test(name))continue
      const source=readFileSync(path,'utf8')
      if(/#(?:003835|065f46|056664|089e9a|0abab5)\b/i.test(source))issues.push(name+' uses legacy teal')
      if(/(?:metric-teal|metricTeal(?:Ink|Graphic|Soft|Edge)?|#00cfcf|#007a7a|#006161)\b/i.test(source)&&!allowed.test(name))issues.push(name+' uses chart-only teal')
    }
    expect(issues).toEqual([])
  })
})
