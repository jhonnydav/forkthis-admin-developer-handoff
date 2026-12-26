// Use the existing Playwright module from the review computer; this test blocks all external traffic.
const {chromium}=require(process.env.FORKTHIS_PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');const out=fs.mkdtempSync(path.join(os.tmpdir(),'ft-dish-workspace-'));
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{const results=[];
for(const [type,width,height] of [['hack',1440,1000],['recipe',390,844],['recipe',1440,1000],['hack',390,844]]){
 const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(30000);const errors=[],blocked=[];page.on('pageerror',err=>errors.push(err.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/*',r=>/^http:\/\/127\.0\.0\.1:5294(?:\/|$)/.test(r.request().url())||r.request().url().startsWith('data:')?r.continue():(blocked.push(r.request().url().split('?')[0]),r.abort()));
 await page.goto('http://127.0.0.1:5294/content');
 await page.getByRole('button',{name:'Open local workspace'}).click();await page.getByRole('button',{name:'Create Content',exact:true}).click();if(await page.getByRole('navigation',{name:'Creation comparison'}).count()||await page.getByText('Creation flow review',{exact:true}).count())throw Error('Historical A/B controls visible on ordinary Content route');
 await page.getByRole('button',{name:type==='hack'?/Fast-Food Hack Customize/:/Home Recipe Create/}).click();
 await page.getByLabel(type==='hack'?'Order Name':'Dish Name',{exact:true}).fill('Chicken Rice Bowl');
 await page.getByLabel('Description',{exact:true}).fill('Grilled chicken, brown rice and black beans. Served in a plain bowl.');
 if(type==='hack'){const loc=page.getByRole('combobox',{name:'Location',exact:true});await loc.fill('Chipotle');await page.getByRole('option',{name:'Chipotle',exact:true}).click();}
 const progress=page.getByRole('navigation',{name:'Creation progress'});await progress.getByRole('button',{name:/Dish photo/i}).click();
 const gen=page.getByRole('button',{name:'Generate image',exact:true});await gen.waitFor();
 const visible=await page.locator('div[aria-label="Dish photo"]').innerText();if(/Image Studio|High protein|Restaurant prompts|Resume session|New Session|Back to Dish Photo|Image brief/i.test(visible))throw Error('Initial clutter: '+visible);
 if(await page.getByRole('complementary',{name:'Live card preview'}).count())throw Error('Duplicate card preview');
 await page.getByLabel('Upload a dish photo').waitFor({state:'attached'});await page.getByRole('button',{name:'Choose from library'}).waitFor();
 await page.screenshot({path:path.join(out,type+'-'+width+'-choices.png')});
 await gen.click();const studio=page.getByRole('region',{name:'Image Studio'});await studio.waitFor();const ws=studio.getByRole('region',{name:'Dish photo workspace'});await ws.waitFor();
 if(await page.getByRole('complementary',{name:'Live card preview'}).count())throw Error('Duplicate card preview on creator');
 const input=studio.getByRole('textbox',{name:'Describe your dish'});if(!(await input.inputValue()).includes('Chicken Rice Bowl'))throw Error('Prefill lost');
 const chat=studio.getByLabel('Photo conversation'),photo=studio.getByLabel('Photo results');await page.waitForTimeout(300);const a=await chat.boundingBox(),b=await photo.boundingBox();console.log({type,width,a,b});
 if(width>=1024&&(b.x<a.x+a.width-2||a.width/(a.width+b.width)<.59))throw Error('Chat not wide left');if(width<1024&&b.y<a.y+a.height-2)throw Error('Phone not reflowed '+JSON.stringify({a,b}));
 await page.screenshot({path:path.join(out,type+'-'+width+'-workspace.png')});
 const count=width>=1024?4:2;
 const options=studio.getByRole('button',{name:'Model and studio options'});
 if(type==='hack'){
   const restaurant=studio.getByRole('combobox',{name:'Restaurant preset'});
   if(await restaurant.inputValue()!=='Chipotle')throw Error('Missing selected restaurant context');
   await restaurant.fill('Synthetic Photo QA Grill');
   await studio.getByRole('option',{name:'Add New Restaurant'}).click();
   const setup=page.getByRole('dialog',{name:'Add New Restaurant'});
   await setup.getByRole('button',{name:'Save name only'}).click();
   await setup.waitFor({state:'hidden'});
   if(await restaurant.inputValue()!=='Synthetic Photo QA Grill')throw Error('Added restaurant not selected');
   await restaurant.fill('Chipotle');
   await studio.getByRole('option',{name:'Chipotle',exact:true}).click();
 }else if(await studio.getByRole('combobox',{name:'Restaurant preset'}).count())throw Error('Recipe exposes irrelevant restaurant choices');
 await options.click();const choices=studio.getByRole('region',{name:'Studio options'});
 const model=choices.getByRole('button',{name:'Studio Demo (Mockup Mode)'});
 if(await model.getAttribute('aria-pressed')!=='true')throw Error('Demo model changed unexpectedly');
 await model.click();await choices.getByRole('button',{name:count+'x'}).click();
 if(await choices.getByRole('button',{name:count+'x'}).getAttribute('aria-pressed')!=='true')throw Error('Variation count not selected');
 await choices.getByRole('button',{name:'Close studio options'}).click();
 await page.screenshot({path:path.join(out,type+'-'+width+'-configured.png')});
 await studio.getByRole('button',{name:'Generate',exact:true}).click();
 await studio.getByRole('button',{name:'Select image '+count,exact:true}).waitFor();if(await studio.getByRole('button',{name:/^Select image /}).count()!==count)throw Error('Wrong candidate count');
 async function visibleAction(locator){await locator.waitFor();await page.waitForTimeout(100);const box=await locator.boundingBox();if(!box||box.y<0||box.y+box.height>height+1||box.x<0||box.x+box.width>width+1)throw Error('Action outside viewport '+JSON.stringify(box));}
 await studio.getByRole('button',{name:'Select image '+count,exact:true}).click();
 await visibleAction(studio.getByRole('button',{name:'Use image',exact:true}));
 await visibleAction(studio.getByRole('button',{name:'Edit image',exact:true}));
 await page.screenshot({path:path.join(out,type+'-'+width+'-selected-visible.png')});

await studio.getByRole('button',{name:'Edit image',exact:true}).click();
 const selected=studio.getByRole('region',{name:'Selected candidate'}),refine=studio.getByRole('region',{name:'Photo refinement chat'});await selected.waitFor();await refine.waitFor();await visibleAction(selected.getByRole('button',{name:'Use Image',exact:true}));
 if(width>=1024){const a=await refine.boundingBox(),b=await selected.boundingBox();if(a.x+a.width>b.x+1)throw Error('Refinement wrong order')}
 await refine.getByRole('textbox',{name:'Message to refine photo'}).fill('Brighter lighting');await refine.getByRole('button',{name:'Send'}).click();try{await refine.getByRole('button',{name:'Restore Previous'}).waitFor()}catch(err){await page.screenshot({path:path.join(out,type+'-'+width+'-edit-failure.png')});console.error(await refine.innerText());throw err}await refine.getByRole('button',{name:'Restore Previous'}).click();
 await page.screenshot({path:path.join(out,type+'-'+width+'-refine.png')});
 await selected.getByRole('button',{name:'Use Image',exact:true}).click();await studio.waitFor({state:'hidden'});await page.getByText('Current dish photo',{exact:true}).waitFor();
 if(await page.getByRole('complementary',{name:'Live card preview'}).count())throw Error('Preview after apply');
 if(type==='hack'){await progress.getByRole('button',{name:/details/i}).click();if(await page.getByRole('combobox',{name:'Location',exact:true}).inputValue()!=='Chipotle')throw Error('Photo studio changed creator restaurant');}
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Page overflow');
 if(errors.length||blocked.length)throw Error(JSON.stringify({errors,blocked}));results.push({type,width,ordinaryContent:true,noABControls:true,passed:true});await context.close();
}
console.log(JSON.stringify({out,results},null,2));}finally{await browser.close()}})().catch(e=>{console.error(e.message);process.exit(1)});
