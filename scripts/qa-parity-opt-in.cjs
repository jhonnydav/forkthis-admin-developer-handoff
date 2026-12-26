const {chromium}=require(process.env.FORKTHIS_PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const O='http://127.0.0.1:5294', endpoint=O+'/__forkthis_demo/catalogue/v1'
const find=async title=>(await(await fetch(endpoint)).json()).items.find(i=>i.title===title)
;(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true})
try {
 const p=await browser.newPage({viewport:{width:1280,height:840}})
 await p.route('**/*',r=>r.request().url().startsWith(O+'/')||r.request().url().startsWith('data:')?r.continue():r.abort())
 await p.goto(O+'/local-parity');await p.getByRole('button',{name:'Open local workspace'}).click()
 const key=Date.now().toString(36)
 async function save(suffix){
  const id='qa-source-not-exported-'+key+suffix
  await p.evaluate(async ({id,suffix})=>{
    const {makeParityFixture}=await import('/src/lib/parityFixtures.ts'); const s=await import('/src/state/contentStore.ts')
    const dish=makeParityFixture('recipe',id,suffix)
    dish.parityUnknownNutrition=undefined
    dish.author='QA private author'; dish.payload.title='QA test '+id
    s.dispatchContent({type:'save',item:dish});s.dispatchContent({type:'submit',id})
  },{id,suffix});return id
 }
 const old=await save('a');await p.goto(O+'/local-parity');await p.getByRole('button',{name:'Start QA authoring'}).click()
 await p.goto(O+'/review/'+old)
 const opt=p.getByRole('checkbox',{name:/Share this synthetic dish/})
 assert.equal(await opt.count(),0)
 const fresh=await save('b');await p.goto(O+'/review/'+fresh);await opt.waitFor();assert.equal(await opt.isChecked(),false)
 await opt.check();await p.getByRole('checkbox',{name:'fat',exact:true}).check()
 await p.getByRole('button',{name:'Approve',exact:true}).click();assert.equal(await find('QA test '+fresh),undefined)
 await p.getByRole('button',{name:'Publish',exact:true}).click();await p.getByText('Available to the connected Web and mobile previews.').waitFor()
 const item=await find('QA test '+fresh)
 assert.match(item.id,/^parity-opt-/);assert.notEqual(item.id,fresh);assert.deepEqual(item.nutrition,{calories:420,proteinG:12,carbsG:null,fatG:0});assert.equal('author' in item,false)
 await p.getByRole('button',{name:'Unpublish test dish'}).click()
 await p.getByText('Removed from the local preview catalogue.').waitFor();assert.equal(await find('QA test '+fresh),undefined)
 console.log(JSON.stringify({existingIneligible:true,newDishOptInOffByDefault:true,notPublishedOnApproval:true,publicIdOpaque:true,explicitZero:true,unknownPreserved:true,withdrawn:true}))
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
