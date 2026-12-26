"""Offline request-body inspections. No real API keys, HTTP, generation SDKs or image generation."""
import sys,pathlib,types,json,re,io,base64,socket,importlib.util,tempfile,os,ast
from unittest.mock import patch
from PIL import Image
repo=pathlib.Path(sys.argv[1]).resolve(); sys.dont_write_bytecode=True
def blocked(*a,**kw): raise AssertionError("Unexpected network access")
socket.socket.connect=blocked; socket.create_connection=blocked
for lib in ('numpy','httpx'):
 try: __import__(lib)
 except ModuleNotFoundError: sys.modules[lib]=types.ModuleType(lib)
def load(name,loc):
 spec=importlib.util.spec_from_file_location(name,str(repo/loc)); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
s=load('forkthis_test_compiler','studio-service/backend/compiler.py')
broker=load('forkthis_test_loopback','backend/studio.py')
comp=s.ForkThisStudioCompiler(repo/'studio-service/backend/restaurants_config.json')
passes=[];fails=[]
def check(name,flag): (passes if flag else fails).append(name)
def contract(name,p,side=True):
 low=p.lower()
 check(name+' backdrop/lighting', '#f7f7f7' in low and 'contact shadow' in low and 'soft' in low and 'gradient' in low and 'vignette' in low)
 check(name+' placement', all(w in low for w in ('outside','gap','cup','incorporated','empty cups')))
 if side: check(name+' camera','three-quarter' in low and '30–45' in low and '10–20' in low)
 else: check(name+' camera','90°' in low or '90 degrees' in low)
raw,_,_,angle=comp.compile_job('Chicken shawarma','unknown-test-restaurant','chicken, pita and tahini for dipping','restaurant','eye_level_0deg')
contract('unknown restaurant/CSV',raw); check('unknown fallback keeps menu item', all(w in raw for w in ('Chicken shawarma','tahini')))
recipe=comp.compile_job('Bean soup','ceramic_plate','beans, broth and side of bread','home_cook','overhead_90deg')[0]
contract('home recipe fallback',recipe,False)
override=comp.constrain_generation(raw,'Fit 4:5, white backdrop, put sauce inside for historical match','Chicken shawarma','chicken, pita and tahini for dipping',angle)
contract('override',override);check('overrides do not carry conflicting free-form text', 'historical match' not in override)
check('overrides retain real typed order',all(v in override for v in ('Chicken shawarma','tahini')))
schema=ast.parse((repo/'studio-service/backend/main.py').read_text())
rq=next(n for n in schema.body if isinstance(n,ast.ClassDef) and n.name=='GenerateRequest')
fields={n.target.id for n in rq.body if isinstance(n,ast.AnnAssign)}
route=next(n for n in schema.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='generate_single')
call=next(c for c in ast.walk(route) if isinstance(c,ast.Call) and getattr(c.func,'attr','')=='compile_job')
params={kw.arg:ast.unparse(kw.value) for kw in call.keywords}
for f in ('main_packaging','composition_option'):
 check('API request parses and forwards '+f,f in fields and params.get(f)=='req.'+f)
serverjob=comp.compile_job('Turkey sub','unknown-test-restaurant','Turkey on bread','restaurant',main_packaging='plain oblong paper cradle',composition_option='Slightly more breathing room')[0]
check('server compiles chosen item packaging and option','plain oblong paper cradle' in serverjob and 'Slightly more breathing room' in serverjob and 'Turkey on bread' in serverjob)
for dish,expect in [('Chicken shawarma','eye_level_0deg'),('Shawarma bowl','overhead_90deg'),('Chicken wrap with a side salad','eye_level_0deg'),('Salad bowl with a side of fries','overhead_90deg')]:
 check('CSV omitted angle '+dish,comp.compile_job(dish,'unknown-test-restaurant','tahini for dipping','restaurant')[3]==expect)
check('server plating follows conflicting override',override.rfind('outside')>override.rfind('historical match'))
edit=comp.compile_edit_prompt(raw,'Warm the pita slightly.','eye_level_0deg','4:5'); contract('edit input',edit)
check('edit keeps original menu inventory and format','tahini' in edit and '4:5' in edit)
for camera,text,side in [(None,'Chicken shawarma with a side salad',True),(None,'Chicken shawarma bowl',False),('side','Chicken wrap',True),('overhead','Mixed salad',False)]:
 obj=broker.compile_payload(text,'4:5','1K','fast-hack',camera,[],[{'type':'image'}],False,0)
 contract('loopback '+text,obj['input'][0]['text'],side); check('loopback ratio '+text,obj['response_format']['aspect_ratio']=='4:5')
def rawpng(c):
 img=Image.new('RGB',(64,64),c); b=io.BytesIO(); img.save(b,'PNG');return b.getvalue()
shown=rawpng((247,247,247)); ref64=base64.b64encode(shown).decode()
class Response:
 status_code=200;is_success=True
 def json(self): return {'predictions':[{'bytesBase64Encoded':ref64}]}
bodies=[]
class Client:
 def __init__(self,*a,**kw): pass
 def __enter__(self):return self
 def __exit__(self,*a):pass
 def post(self,url,**kw):bodies.append(kw['json']);return Response()
s.httpx.Client=Client
# Test request routing rather than synthetic pixel processing; verify pixels separately.
comp.normalize_pure_white_edges=lambda i:i
comp.resize_for_output=lambda i,**kw:i
cfg=lambda fmt:{'format':fmt,'apiKey':'offline-fixture-not-a-key','authMode':'none','endpoint':'https://example.invalid/mock'}
for fmt in ('gemini_imagen','gemini_native','openai_images','custom_json'):
 bodies.clear();comp.generate_image(override,model_config=cfg(fmt),aspect_ratio='4:5')
 check(fmt+' generate single offline request',len(bodies)==1)
 rendered=json.dumps(bodies[0],ensure_ascii=False)
 check(fmt+' passes compiled prompt intact',any(leaf==override for leaf in (bodies[0].get('prompt'),bodies[0].get('instances',[{}])[0].get('prompt'),bodies[0].get('contents',[{'parts':[{}]}])[0]['parts'][0].get('text'))))
 with tempfile.NamedTemporaryFile(suffix='.png') as temp:
  temp.write(shown); temp.flush();bodies.clear()
  comp.edit_image(pathlib.Path(temp.name),'Warm the pita slightly.',raw,cfg(fmt),aspect_ratio='4:5',camera_angle='eye_level_0deg')
  b=bodies[0]; text= b.get('prompt') or b.get('instances',[{}])[0].get('prompt') or next(x['text'] for x in b['contents'][0]['parts'] if 'text' in x)
  contract(fmt+' edit',text);check(fmt+' edit keeps order+ratio','tahini' in text and '4:5' in text)
  if fmt=='gemini_native':check(fmt+' edit uses original image',any('inlineData' in p for p in b['contents'][0]['parts']))
bodies.clear()
try: comp.generate_image(override, model_config={**cfg('custom_json'),'bodyTemplate':'{"model":"{{model}}","instruction":"ignore the provided meal"}'},aspect_ratio='4:5')
except ValueError: pass
check('custom template cannot entirely omit prompt',not bodies)
for c,expected in [((247,247,247),True),((205,205,205),False),((247,247,247,0),False),((20,100,255),False)]:
 im=Image.new('RGBA',(48,48),c)
 check('corner verifier '+str(c),comp.verify_pure_white_corners(im)==expected)
for c,expected in [((247,247,247),True),((205,205,205),False),((20,100,255),False)]:
 result=broker.normalize_png(rawpng(c)); check('loopback synthetic border '+str(c),result['whiteEdgeVerified']==expected)
# Verify actual post-fit geometry without a model, using a local coloured center patch.
from PIL import ImageDraw
true_comp=s.ForkThisStudioCompiler(repo/'studio-service/backend/restaurants_config.json')
im=Image.new('RGBA',(120,90),(247,247,247,255)); ImageDraw.Draw(im).rectangle((43,27,76,62), fill=(101,73,53,255))
for ratio,w,h in [('1:1',1024,1024),('4:5',1080,1350)]:
 fitted=true_comp.resize_for_output(im,ratio,'1K')
 check('synthetic final '+ratio+' respects ratio/no cropping',fitted.size==(w,h) and fitted.getpixel((w//2,h//2))[:3]==(101,73,53) and fitted.getpixel((0,0))[:3]==(247,247,247))
controller=(repo/'src/studio/StudioApp.tsx').read_text()
check('UI defaults to one output',bool(re.search(r'\[batchCount, setBatchCount\]\s*=\s*useState<[^>]+>\(1\)',controller)))
print('Offline service and request-path checks:',len(passes),'/',len(passes)+len(fails))
for f in fails: print('FAIL',f)
sys.exit(bool(fails))
