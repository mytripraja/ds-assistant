from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import json,base64,time
def token(n):
 body=dict(sub='test',iat=int(time.time())+n,exp=int(time.time())+3600,auth_time=100)
 return 'e30.'+base64.urlsafe_b64encode(json.dumps(body).encode()).decode().rstrip('=')+'.c'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block')
 fresh=token(2)
 sessions=[]
 def serve(r):
  u=urlsplit(r.request.url)
  if u.hostname=='securetoken.googleapis.com':
   return r.fulfill(json=dict(access_token=fresh,refresh_token='fake',expires_in='3600'),headers={'Access-Control-Allow-Origin':'*'})
  if u.hostname=='identitytoolkit.googleapis.com':
   return r.fulfill(json={'users':[{'localId':'test','email':'test@example.org','emailVerified':True}]},headers={'Access-Control-Allow-Origin':'*'})
  if u.path=='/api/config':return r.fulfill(json=dict(configured=True,apiKey='demo'))
  if u.path=='/api/status':return r.fulfill(status=200 if sessions else 401,json=dict(sync=True))
  if u.path=='/api/session':
   sessions.append(r.request.headers.get('authorization'))
   return r.fulfill(json=dict(ok=True))
  if u.path=='/api/vault':return r.fulfill(json={})
  r.fulfill(path='.pages/'+(u.path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 t.on('pageerror',lambda e:print(e))
 t.goto('https://assistant.deepusiva.com/')
 t.evaluate("""old=>{
  localStorage.dsTrustedOwner='test'
  localStorage['firebase:authUser:demo:[DEFAULT]']=JSON.stringify({uid:'test',email:'test@example.org',emailVerified:true,isAnonymous:false,providerData:[],stsTokenManager:{refreshToken:'fake',accessToken:old,expirationTime:Date.now()+3500000},apiKey:'demo',appName:'[DEFAULT]'})
 }""",token(1))
 t.reload()
 t.locator('#unlock').wait_for(timeout=15000)
 assert sessions==['Bearer '+fresh]
 t.evaluate("async()=>{await (await import('/owner.js')).forget()}")
 assert t.evaluate("!localStorage.dsTrustedOwner")
 print('Mock Firebase session renewal, owner verification retry and sign-out passed')
 b.close()
