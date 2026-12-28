from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(60000)
 errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
 calls=[]
 vault={}
 def serve(r):
  path=urlsplit(r.request.url).path
  if path.startswith('/api/'):
   calls.append(path)
   if path=='/api/vault':
    if r.request.method=='PUT':
     vault.update(etag=str(len(calls)),payload=r.request.post_data_json['payload'])
    return r.fulfill(json=vault)
   return r.fulfill(json={'sync':True,'ai':True})
  r.fulfill(path='.pages/'+(path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 def unlock():
  t.goto('https://assistant.deepusiva.com/#devices')
  t.locator('#unlock').wait_for()
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
  t.locator('nav').get_by_text('Chat',exact=True).click()
 def chat(q,expected):
  t.locator('#chatInput').fill(q)
  t.locator('#chatInput').press('Enter')
  t.locator('#history article').last.get_by_text(expected).wait_for()
 dialogs=[]
 t.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
 t.route('**/api/chat',lambda r:r.fulfill(json={'answer':'Provider received the question'}))
 unlock()
 for q in ['what are the tasks you can handle?', 'How do you create a task?', 'Which tasks can you manage?']:
  chat(q,'Provider received the question')
 assert t.locator('.actionCard').count()==0
 dialogs.clear()
 print('Task discussion forwarded without scheduling')
 t.get_by_role('button',name='Hands-free mode',exact=True).click()
 t.locator('#clipBar').get_by_text('Listening for Hey DS').wait_for()
 t.wait_for_timeout(1300)
 assert t.locator('#clipBar').get_attribute('data-detector')=='silero'
 assert t.evaluate("listener.rms>=0") and '/api/speech' not in calls
 t.get_by_role('button',name='Stop listening',exact=True).click()
 assert t.evaluate('!listener&&!voiceMode.on')
 t.get_by_role('button',name='Hey DS',exact=True).click()
 t.locator('#clipBar').get_by_text('Listening for Hey DS').wait_for()
 t.get_by_role('button',name='Stop listening',exact=True).click()
 assert not dialogs,dialogs
 print('Cold Vosk + Silero, microphone input, stop and warm restart passed')
 t.route('**/api/vault',lambda r:r.fulfill(status=401,json={'code':'expired'}))
 t.evaluate("async()=>{localStorage.syncMode='yes';await syncNow();go('Transfer')}")
 assert 'HTTP 401' in t.inner_text('[data-detail]') and 'expired' in t.inner_text('[data-detail]')
 t.unroute('**/api/vault')
 t.evaluate("async()=>{await syncNow()}")
 assert vault.get('payload')
 t.evaluate("lastTag='';void 0")
 vault['payload']['iv']='A'*16
 t.evaluate("async()=>{await syncNow()}")
 assert 'AES-GCM' in t.inner_text('[data-detail]')
 assert not errors,errors
 print('Expired login and mismatched encrypted vault diagnostics passed')
