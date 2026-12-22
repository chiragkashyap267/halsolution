"""Destructive integration checks only against disposable local preview storage."""
import copy,json,http.cookiejar,os,sys,urllib.request,urllib.error,urllib.parse
from pathlib import Path
base=sys.argv[1].rstrip('/')
assert urllib.parse.urlparse(base).hostname in ('127.0.0.1','localhost')
store=Path(os.environ['HAL_TEST_CONTENT_DIR']);saved={n:(store/n).read_bytes() if (store/n).exists() else None for n in ['content.json','requests.json']}
admin=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
guest=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
count=0
def call(client,path,data=None,status=200,token=None):
 global count
 headers={'Content-Type':'application/json'}
 if token:headers['X-CSRF-Token']=token
 req=urllib.request.Request(base+path,data=None if data is None else json.dumps(data).encode(),headers=headers)
 try:r=client.open(req)
 except urllib.error.HTTPError as e:r=e
 raw=r.read();assert r.code==status,(path,r.code,raw.decode());count+=1
 return json.loads(raw)
try:
 call(guest,'/api/admin.php?action=requests',status=401)
 session=call(admin,'/api/admin.php?action=session');token=session['csrfToken']
 login=call(admin,'/api/admin.php?action=login',{'password':os.environ['HAL_TEST_ADMIN_PASSWORD']},token=token);token=login['csrfToken']
 content=call(admin,'/api/admin.php?action=content');assert len(content['blogs'])==16
 assert len(content['categories'])==9 and len(content['products'])==87
 legacy=copy.deepcopy(content);legacy.pop('imageEditingReady',None)
 legacy.pop('catalogVersion');legacy.pop('categories')
 legacy['products']=[{'name':'Old AC','category':'appliances','id':'scrap-15','active':True}]
 legacy['settings']['heroTitle']='Stored admin title'

 (store/'content.json').write_text(json.dumps(legacy),encoding='utf-8')
 content=call(admin,'/api/admin.php?action=content');assert next(p for p in content['products'] if 'UPS' in p['name'])['img']=='images/products/ups.svg'
 assert len(content['products'])==87 and content['settings']['heroTitle']=='Stored admin title'
 product=copy.deepcopy(next(p for p in content['products'] if 'UPS' in p['name']))
 product['img']='images/logo.png';product['price']=123.45
 content=call(admin,'/api/admin.php?action=product',{'revision':content['revision'],'product':product},token=token)
 public=call(guest,'/api/content.php');assert next(p for p in public['products'] if p['id']==product['id'])['img']=='images/logo.png'
 original=copy.deepcopy(content['blogs'][0]);changed={**original,'title':'Edited complete article card','description':'Updated card summary','image':'images/logo.png','body':'<h2>Updated content</h2><p>Visible text <strong>bold</strong></p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">Unsafe link</a>'}
 content=call(admin,'/api/admin.php?action=blog',{'revision':content['revision'],'blog':changed},token=token)
 body=content['blogs'][0]['body'];assert '<script' not in body and 'onerror' not in body and 'javascript:' not in body and '<strong>bold</strong>' in body
 html=guest.open(base+'/'+original['url']).read().decode();assert 'Edited complete article card' in html and 'Updated content' in html and 'alert(1)' not in html
 call(admin,'/api/admin.php?action=blog',{'revision':content['revision']-1,'blog':changed},status=409,token=token)
 changed['active']=False
 content=call(admin,'/api/admin.php?action=blog',{'revision':content['revision'],'blog':changed},token=token)
 assert len(call(guest,'/api/content.php')['blogs'])==15
 try:guest.open(base+'/'+original['url']);raise AssertionError('Hidden article exposed')
 except urllib.error.HTTPError as e:assert e.code==404
 added={**original,'id':'','title':'New article from admin','published':'2026-12-01','body':'<h2>New heading</h2><p>New article body</p>','active':True}
 content=call(admin,'/api/admin.php?action=blog',{'revision':content['revision'],'blog':added},token=token)
 assert 'New article body' in guest.open(base+'/'+content['blogs'][-1]['url']).read().decode()
 settings={**content['settings'],'companyName':'Local manager test','aboutText':'Updated introduction.','footerTitle':'Updated footer heading'}
 content=call(admin,'/api/admin.php?action=settings',{'revision':content['revision'],'settings':settings},token=token)
 assert call(guest,'/api/content.php')['settings']['companyName']=='Local manager test'
 session=call(guest,'/api/pickup.php?action=session');gcsrf=session['csrfToken']
 pickup={'name':'Disposable QA customer','phone':'9876543210','address':'Test address','city':'Greater Noida','pincode':'201308','items':[{'category':'laptops','productId':'hal-laptop-complete-dead','quantity':2}],'date':'','slot':'flexible','notes':'Do not contact: local test only','request_key':'a'*32}
 call(guest,'/api/pickup.php?action=guest',pickup,status=403)
 assert len(session['categories'])==9
 hidden={**product,'active':False}
 content=call(admin,'/api/admin.php?action=product',{'revision':content['revision'],'product':hidden},token=token)
 call(admin,'/api/admin.php?action=product',{'revision':content['revision'],'product':{**product,'category':'unknown'}},status=422,token=token)
 call(guest,'/api/pickup.php?action=guest',{**pickup,'items':[{'productId':hidden['id'],'category':hidden['category']}]},status=422,token=gcsrf)
 first={'category':'laptops','productId':'hal-laptop-complete-dead','quantity':2,'price':1}
 second={'category':'laptops','productId':'hal-laptop-battery-loose','quantity':0.3}
 for bad in [[first,first],[{**first,'category':'parts'}],[{**first,'quantity':-1}],[{**first,'productId':'missing'}]]:
  call(guest,'/api/pickup.php?action=guest',{**pickup,'items':bad},status=422,token=gcsrf)
 pickup['items']=[first,second,{'category':'fans','productId':'hal-ceiling-fan','quantity':None}]
 result=call(guest,'/api/pickup.php?action=guest',pickup,status=201,token=gcsrf)
 duplicate=call(guest,'/api/pickup.php?action=guest',pickup,status=201,token=gcsrf);assert duplicate==result
 call(guest,'/api/pickup.php?action=guest',{**pickup,'name':'Changed request'},status=409,token=gcsrf)
 call(guest,'/api/pickup.php?action=guest',{**pickup,'phone':'bad'},status=422,token=gcsrf)
 requests=call(admin,'/api/admin.php?action=requests');assert requests['total']==1
 order=requests['requests'][0];assert order['phone']=='+919876543210' and order['items'][0]['quantity']==2 and order['phoneVerified'] is False
 assert [i['price'] for i in order['items']]==[210,120,45] and order['items'][1]['quantity']==0.3
 assert not {'key','fingerprint','ipHash'} & order.keys()
 update={'reference':order['reference'],'version':order['version'],'status':'confirmed','adminNotes':'Called customer'}
 call(admin,'/api/admin.php?action=request',update,token=token)
 call(admin,'/api/admin.php?action=request',update,status=409,token=token)
 order=call(admin,'/api/admin.php?action=requests&status=confirmed')['requests'][0];assert order['adminNotes']=='Called customer'
 assert call(admin,'/api/admin.php?action=requests&q=NotExisting')['total']==0
 assert 'Disposable QA customer' not in json.dumps(call(guest,'/api/content.php'))
 print('PASS:',count,'manager checks: full blog editing, image persistence, draft visibility, SSR, sanitization, settings, guest storage, deduplication, request updates and authorization.')
finally:
 for name,backup in saved.items():
  if backup is None:(store/name).unlink(missing_ok=True)
  else:(store/name).write_bytes(backup)
