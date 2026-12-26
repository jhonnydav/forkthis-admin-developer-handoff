/** Synthetic contract probe. Fresh Playwright storage, loopback only. No production/browser account data. */
const {chromium}=require(process.env.FORKTHIS_PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const O='http://127.0.0.1:5294', endpoint=O+'/__forkthis_demo/catalogue/v1'
const fixture=()=>({id:'parity-citrus-bowl',kind:'recipe',status:'draft',author:'Local QA',createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z',payload:{id:'parity-citrus-bowl',title:'Citrus Rice Bowl',description:'Rice with a squeeze of citrus.',image:'/img/figma-2026-10/c2e3f',time:'15 min',difficulty:'Easy',category:'lunch',calories:420,protein:12,carbs:null,fat:0,ingredients:['Cooked rice · 1 cup','Lemon · 1 wedge'],steps:['Place rice in a bowl.','Finish with a squeeze of lemon.'],filterTags:['Citrus']}})
const lookup=async()=>{let r=await fetch(endpoint);assert.equal(r.status,200);let dto=await r.json();assert.equal(dto.schemaVersion,1);return dto.items.find(i=>i.id==='parity-citrus-bowl')}
async function waitFor(fn){for(let i=0;i<80;i++){if(await fn())return;await new Promise(r=>setTimeout(r,75))}throw Error('Local feed did not reach expected state')}
;(async()=>{let b=await chromium.launch({channel:'chrome',headless:true})
try{
  const c=await b.newContext({viewport:{width:1280,height:840}}),p=await c.newPage()
  const problems=[];p.on('pageerror',err=>problems.push(err.message))
  await p.route('**/*',r=>r.request().url().startsWith(O+'/')||r.request().url().startsWith('data:')?r.continue():r.abort())
  await p.goto(O+'/content')
  await p.getByRole('button',{name:'Open local workspace'}).click()
  // Clean up just this reserved fixture if rerun. No writes to any real catalogue.
  await p.evaluate(async url=>{let r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'withdraw',id:'parity-citrus-bowl'})});if(!r.ok)throw Error('Cleanup failed')},endpoint)
  await p.evaluate(async draft=>{let {dispatchContent}=await import('/src/state/contentStore.ts');dispatchContent({type:'save',item:draft});dispatchContent({type:'submit',id:draft.id})},fixture())
  assert.equal(await lookup(),undefined)
  await p.goto(O+'/review/parity-citrus-bowl')
  await p.getByRole('button',{name:'Approve',exact:true}).click()
  assert.equal(await lookup(),undefined)
  await p.getByRole('button',{name:'Publish',exact:true}).click()
  await waitFor(async()=>!!await lookup())
  let observed=await lookup();assert.deepEqual(observed.nutrition,{calories:420,proteinG:12,carbsG:null,fatG:0});assert.deepEqual(observed.steps,fixture().payload.steps)
  assert.equal((await fetch(observed.imageUrl)).headers.get('content-type'),'image/webp')
  await p.screenshot({path:process.env.FORKTHIS_PARITY_SCREENSHOT || '/tmp/forkthis-parity-admin-published.png'})
  await p.evaluate(async()=>{let {dispatchContent}=await import('/src/state/contentStore.ts');dispatchContent({type:'unpublish',id:'parity-citrus-bowl'})})
  await waitFor(async()=>!await lookup())
  await p.evaluate(async()=>{let {dispatchContent}=await import('/src/state/contentStore.ts');dispatchContent({type:'publish',id:'parity-citrus-bowl'})})
  await waitFor(async()=>!!await lookup())
  assert.deepEqual(problems,[]); console.log(JSON.stringify({id:observed.id,absentBeforePublish:true,absentAfterApproval:true,publishedViaReviewUI:true,unpublishRemoved:true,republished:true,nutrition:observed.nutrition,imageLoaded:true,pageErrors:problems}))
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
