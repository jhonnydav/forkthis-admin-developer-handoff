const {chromium}=require(process.env.FORKTHIS_PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const out=fs.mkdtempSync(path.join(os.tmpdir(),'ft-image-actions-'));
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 for(const [width,height,mode] of [[390,844,'reduce'],[1440,1000,'no-preference']]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:mode});
  const page=await context.newPage();const errors=[],outside=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>/^http:\/\/127\.0\.0\.1:5294(?:\/|$)/.test(r.request().url())||r.request().url().startsWith('data:')?r.continue():(outside.push(r.request().url()),r.abort()));
  await page.goto('http://127.0.0.1:5294/content');await page.getByRole('button',{name:'Open local workspace'}).click();
  await page.getByRole('button',{name:'Image Studio',exact:true}).first().click();const studio=page.getByRole('dialog',{name:'Image Studio'});
  await studio.getByRole('button',{name:'Model and studio options'}).click();await studio.getByRole('button',{name:'4x'}).click();await studio.getByRole('button',{name:'Close studio options'}).click();
  await studio.getByRole('textbox',{name:'Describe your dish'}).fill('Grilled chicken rice bowl with rice and black beans');await studio.getByRole('button',{name:'Generate',exact:true}).click();
  await studio.getByRole('status',{name:'Preparing image candidates'}).waitFor();await studio.getByRole('button',{name:'Select image 4'}).click();
  async function visibleAction(locator){await locator.waitFor();await page.waitForTimeout(100);const box=await locator.boundingBox();if(!box||box.y<0||box.y+box.height>height+1||box.x<0||box.x+box.width>width+1)throw Error('Action outside viewport '+JSON.stringify(box));await locator.click({trial:true});}
  await visibleAction(studio.getByRole('button',{name:'Use image',exact:true}));
  await visibleAction(studio.getByRole('button',{name:'Edit image',exact:true}));
  await page.screenshot({path:path.join(out,'selected-'+width+'.png')});
  await studio.getByRole('button',{name:'Edit image',exact:true}).click();
  const selected=studio.getByRole('region',{name:'Selected candidate'}),refine=studio.getByRole('region',{name:'Photo refinement chat'});
  await visibleAction(selected.getByRole('button',{name:'Use Image',exact:true}));
  await page.screenshot({path:path.join(out,'refinement-'+width+'.png')});
  await refine.getByRole('textbox',{name:'Message to refine photo'}).fill('Brighter lighting');await refine.getByRole('button',{name:'Send'}).click();
  await refine.getByRole('button',{name:'Restore Previous'}).click();
  await visibleAction(selected.getByRole('button',{name:'Use Image',exact:true}));
  await selected.getByRole('button',{name:'Use Image',exact:true}).click();await studio.waitFor({state:'hidden'});
  if(errors.length||outside.length)throw Error(JSON.stringify({errors,outside}));console.log({width,mode,passed:true});await context.close();
 }console.log({out});
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
