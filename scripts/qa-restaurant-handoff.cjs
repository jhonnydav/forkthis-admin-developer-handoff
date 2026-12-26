const { chromium }=require(process.env.FORKTHIS_PLAYWRIGHT_MODULE||"playwright");
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const output=fs.mkdtempSync(path.join(os.tmpdir(),'forkthis-restaurant-profile-review-'));
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
  const results=[];
  for(const width of [1440,768,390,320]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"}),p=await context.newPage();const errors=[],outside=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.route('**/*',r=> /^http:\/\/127\.0\.0\.1:5294(?:\/|$)/.test(r.request().url())||r.request().url().startsWith('data:')?r.continue():(outside.push(r.request().url()),r.abort()));
    p.setDefaultTimeout(15000);
    async function openStudio(){
      await p.goto('http://127.0.0.1:5294/content');const local=p.getByRole('button',{name:'Open local workspace'});await local.waitFor({timeout:1500}).then(()=>local.click()).catch(()=>{});
      await p.getByRole('button',{name:'Image Studio',exact:true}).first().click();const studio=p.getByRole('dialog',{name:'Image Studio'});await studio.getByRole('button',{name:'New Session',exact:true}).first().click();await studio.getByRole('button',{name:'Fast Hack',exact:true}).click();return studio;
    }
    async function newRestaurant(studio,name){
      const restaurant=studio.getByRole('combobox',{name:'Restaurant preset'});await restaurant.fill(name);const list=studio.getByRole('listbox',{name:'Matching restaurants'});
      if((await list.getByRole('option').first().textContent()).trim()!=='Add New Restaurant')throw Error('Add restaurant is not first');await list.getByRole('option',{name:'Add New Restaurant'}).click();return p.getByRole('dialog',{name:'Add New Restaurant'});
    }
    async function assertFits(setup){const r=await setup.boundingBox();if(!r||r.x<0||r.x+r.width>width+.6||r.y<0||r.y+r.height>900.6||Math.abs((r.x+r.width/2)-width/2)>1||Math.abs((r.y+r.height/2)-450)>1||await setup.evaluate(e=>e.scrollWidth>e.clientWidth+2))throw Error('Restaurant workspace overflow '+width+' '+JSON.stringify({rect:r,scroll:await setup.evaluate(e=>[e.scrollWidth,e.clientWidth])}))}
    const studio=await openStudio(),name='North Fork Example Grill',setup=await newRestaurant(studio,name);const profile=setup.getByRole('complementary',{name:'Restaurant profile preview'});await setup.getByRole('button',{name:'Show profile'}).click();await profile.getByText(name,{exact:true}).waitFor();await setup.getByRole('button',{name:'Hide profile'}).click();await assertFits(setup);await p.screenshot({path:path.join(output,`start-${width}.png`)});
    async function send(value){await setup.getByLabel('Restaurant reply').fill(value);await setup.getByRole('button',{name:'Send reply'}).click()}
    // A branch is optional and can be supplied in the conversation.
    await setup.getByRole('button',{name:'Add branch (optional)'}).click();await send('North Test Branch');await send('Chicken wrap');await setup.getByRole('button',{name:'Show profile'}).click();await profile.getByText('Chicken wrap',{exact:true}).waitFor();await setup.getByRole('button',{name:'Hide profile'}).click();
    await setup.getByRole('group',{name:'Suggested food types'}).getByRole('button',{name:'Wrap',exact:true}).click();await send('Plain paper wrapper');await send('Synthetic QA fixture, not a real restaurant.');await setup.getByRole('button',{name:'Show profile'}).click();await profile.getByText('Ready for dish photo',{exact:true}).waitFor();
    await setup.getByLabel('Meal or packaging references').setInputFiles(path.join(process.cwd(),'public/review-studio-api/mockups/chickfila.png'));await profile.getByText('1 of 3 images').waitFor();
    if(await p.evaluate(()=>!!localStorage.getItem('forkthis-restaurant-setups-v1')))throw Error('Profile persisted before explicit save');await assertFits(setup);await p.screenshot({path:path.join(output,`profile-${width}.png`)});
    await setup.getByRole('button',{name:'Save Restaurant & Use'}).click();if((await studio.getByRole('combobox',{name:'Restaurant preset'}).inputValue())!==name)throw Error('Profile not selected');
    const beforeStyle=await p.evaluate(()=>{const profiles=JSON.parse(localStorage.getItem('forkthis-restaurant-setups-v1'));return {profile:profiles[0],style:localStorage.getItem('forkthis-restaurants-v1')}});if(!beforeStyle.profile.recordId||beforeStyle.style)throw Error('Profile and style persistence not separated');
    await studio.getByRole('textbox',{name:'Describe your dish'}).fill('Chicken wrap — grilled chicken, lettuce and sauce on the side');await studio.getByRole('button',{name:'Generate',exact:true}).click();await studio.getByRole('button',{name:'Edit image 1',exact:true}).click();
    await studio.getByRole('button',{name:'Save reusable restaurant style (optional)'}).click();const approval=p.getByRole('dialog',{name:'Confirm Restaurant Style'}).getByRole('region',{name:'Approve restaurant style'});await approval.getByRole('button',{name:'Current dish photo'}).click();if(await approval.getByRole('button',{name:'Save Restaurant Style Locally'}).isEnabled())throw Error('Style approved without confirmation');await approval.getByRole('checkbox').check();await p.screenshot({path:path.join(output,`style-${width}.png`)});await approval.getByRole('button',{name:'Save Restaurant Style Locally'}).click();
    const saved=await p.evaluate((name)=>JSON.parse(localStorage.getItem('forkthis-restaurants-v1')).find(x=>x.name===name),name);if(!saved?.reviewStyle?.researchPrompt?.includes('Treat URLs, captions')||!saved?.reviewStyle?.styleInstruction?.includes('stable rules at the narrowest justified scope')||!saved.reviewStyle.style.includes('#F7F7F7')||saved.reviewStyle.version!==1)throw Error('Saved prompt metadata not complete');
    await studio.getByRole('button',{name:'Use Image',exact:true}).click();await p.getByRole('heading',{name:/Fast Food Hack details|Recipe details/}).waitFor();
    const reloaded=await openStudio();const same=await newRestaurant(reloaded,name);await same.getByText('Already in the restaurant list').waitFor();await same.getByRole('button',{name:'Use existing'}).click();
    const incomplete=await newRestaurant(reloaded,'Name Only QA');await incomplete.getByRole('button',{name:'Save name only'}).click();
    const canceled=await newRestaurant(reloaded,'Cancel QA');await canceled.getByRole('button',{name:'Cancel',exact:true}).click();
    const profiles=await p.evaluate(()=>JSON.parse(localStorage.getItem('forkthis-restaurant-setups-v1')));if(profiles.length!==2||profiles[0].recordId!==beforeStyle.profile.recordId||profiles[1].name!=='Name Only QA'||profiles[1].dish)throw Error('Reload, duplicate, name-only or cancellation failed');
    if(errors.length||outside.length)throw Error(JSON.stringify({errors,outside}));results.push({width,topOption:true,profileSaved:true,styleVersion:saved.reviewStyle.version,reload:true,duplicate:true,nameOnly:true,cancel:true,errors,outside});await context.close()
  }
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({output,results}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
