"""Offline compiler conformance. Arguments: candidate root. No image generation or external services."""
import sys, os, json, pathlib, importlib.util, re, subprocess, collections
HERE=pathlib.Path(__file__).resolve().parent
REPO=pathlib.Path(sys.argv[1]).resolve(); sys.dont_write_bytecode=True
cases=json.loads((HERE/'cases.json').read_text())
probes=json.loads(subprocess.check_output(['node',str(HERE/'probe.cjs'),str(REPO)]))
def load(name,p):
    spec=importlib.util.spec_from_file_location(name,str(REPO/p)); mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod); return mod
hand=load('forkthis_prompt_qa','docs/handoff/prompt_builder.py')
rs=json.loads((REPO/'prompt-system/restaurants.json').read_text())
handcases=[]
for c in cases:
    item=next((i for r in rs if r['id']==c.get('rid') for i in r['items'] if i['id']==c.get('iid')), {})
    handcases.append({'id':c['id'],'p':hand.build_prompt(c['dish'],c['ingredients'],c['foodType'],packaging=item.get('packaging'),serving=c.get('serving'),aspect_ratio=c['aspectRatio'])})
probes['docs/handoff/prompt_builder.py']=handcases
failures=[]; totals=collections.Counter()
def check(name,scope,ok):
    totals[scope]+=1
    if not ok: failures.append((scope,name))
def inspect(scope,c,p):
    key=c['id']; low=p.lower()
    def has(label,*words): check(key+':'+label,scope,all(re.search(s,low,re.S) for s in words))
    has('main and named inventory',re.escape(c['dish'].lower()),*(re.escape(i.lower()) for i in c['ingredients']))
    has('outside, gap, own vessels','outside.*main','gap','own.*cup','side','no nesting|not nested|never nest','compartment')
    has('incorporated/not duplicated','incorporated','never duplicate|no duplicate','unspecified')
    has('no invented extras or spurious safety guarantee','unlisted','empty cups','safety claims|allerg')
    has('requested frame',c['aspectRatio'])
    has('seamless pale studio light',r'#f7f7f7','seamless','soft','contact shadow')
    check(key+':no stale backdrop',scope,'#cdcdcd' not in low and '#ffffff' not in low)
    if c['angle']=='horizontal': has('low three-quarter',r'three.quarter',r'30.{0,3}45',r'10.{0,3}20','already.exposed|if.*exposed')
    else: has('top-down exception','90','top.down|overhead')
    for s in c.get('serving',[]):
        role={'sauce_on_side':'external plain cup','side':'external plain container','incorporated':'incorporated in the main'}[s['placement']]
        has('role '+s['name'],re.escape(s['name'].lower())+r'[^\n]{0,50}'+role)
    check(key+':no affirmative front view',scope,not re.search(r'(?:^|[.:]\s+)straight.on horizontal|shot directly from front|strict eye.level 0',low))
    if c.get('rid'):
        has('blank packaging','no logo|without logos|unprinted|no text.*logos')
        check(key+':restaurant name withheld',scope,c['rid'].replace('-',' ') not in low)
    if key=='combo-three-sides': check(key+':no legacy preset food',scope,'coleslaw cup and a lidded' not in low and 'crinkle fries, toast' not in low)
for scope,rows in probes.items():
    if scope=='briefs':continue
    for c,r in zip(cases,rows,strict=True): inspect(scope,c,r['p'])
for r,expected in zip(probes['briefs'],['eye_level_0deg','overhead_90deg','eye_level_0deg','overhead_90deg','overhead_90deg','eye_level_0deg'],strict=True):
    check('resolved '+r['text']+' -> '+str(r.get('angle') or r.get('question')),'briefs',r.get('angle')==expected)
for k,v in totals.items(): print(k,v-sum(sc==k for sc,issue in failures),'/',v)
for k,lst in __import__('itertools').groupby(failures,key=lambda i:i[0]):
    issues=[x[1] for x in lst]; print('FAIL',k,issues[:7],('+'+str(len(issues)-7)+' more') if len(issues)>7 else '')
sys.exit(bool(failures))
