const fs=require('node:fs'),path=require('node:path');
const repo=path.resolve(process.argv[2]||process.cwd()), ts=require(path.join(repo,'node_modules/typescript'));
require.extensions['.ts']=(m,p)=>{const s=fs.readFileSync(p,'utf8').replace(/ with \{ type: ["']json["'] \}/g,'');m._compile(ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,p);};
const suites=['prompt-system/buildPrompt.ts','src/studio/promptSystem/buildPrompt.ts'];
const cases=require('./cases.json'), out={};
for(const suite of suites){
  const m=require(path.join(repo,suite));
  out[suite]=cases.map(c=>{
    let item=c.rid&&m.RESTAURANTS.find(r=>r.id===c.rid)?.items.find(i=>i.id===c.iid);
    if(c.rid&&!item){throw Error('Incorrect QA restaurant fixture '+c.rid+'/'+c.iid+'; see real fixture inventory')}
    const p=item?m.buildRestaurantPrompt(c.rid,c.iid,c):m.buildPrompt(c);
    return {id:c.id,p};
  });
}
const b=require(path.join(repo,'src/studio/studioBrief.ts'));
for(const [kind,text] of [['fast_hack','Chicken shawarma'],['fast_hack','Chicken shawarma bowl'],['fast_hack','Chicken shawarma wrap with a side salad'],['fast_hack','Salad bowl with a side of fries'],['recipe','Caesar salad'],['fast_hack','Turkey sub']]){
 const r=b.resolveBrief({kind,text}); (out.briefs ||= []).push({text,angle:r.brief?.cameraAngle,kind:r.brief?.foodType,question:r.question});
}
console.log(JSON.stringify(out));
