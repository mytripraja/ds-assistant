from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(45000)
 t.on('pageerror',lambda e:print('error',e))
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
 writes=[]
 def social(r):
  q=r.request.post_data_json
  if q['action']=='channels':return r.fulfill(json={'channels':[{'id':'test','identifier':'facebook','name':'Test / Sandbox'}]})
  if q['action']=='status':return r.fulfill(json={'id':'sandbox','status':'Published'})
  assert q['approved']
  writes.append(q)
  r.fulfill(json={} if len(writes)==1 else {'id':'sandbox'})
 t.route('**/api/social',social)
 t.route('**/api/leads',lambda r:r.fulfill(json={'test':True,'leads':[{'id':'a'*64,'from':'123456789','name':'Test','at':1234567890,'text':'quote'}]}))
 unlock()
 def click(label):
  t.get_by_role('button',name=label,exact=True).last.click()
 chat('Draft a post for Deepu Siva about solar installation and schedule it for tomorrow at 6 PM','Interested in solar')
 click('Edit')
 click('Load accounts')
 t.locator('[name=channel]').last.select_option('test')
 click('Review changes')
 assert not writes
 click('Confirm')
 t.get_by_text('Failed —',exact=False).last.wait_for()
 click('Retry')
 assert len(writes)==1
 click('Load accounts')
 t.locator('[name=channel]').last.select_option('test')
 click('Review changes')
 click('Confirm')
 t.get_by_text('Confirmed · Scheduled',exact=False).last.wait_for()
 assert len(writes)==2 and writes[0]['operation']!=writes[1]['operation']
 click('Planner')
 click('Check status')
 t.get_by_text('Published',exact=False).last.wait_for()
 click('Leads')
 for _ in range(2):
  click('Refresh WhatsApp')
  t.locator('#bizStatus').get_by_text('recent messages').wait_for()
 assert t.evaluate("group('Lead').length")==1
 click('Draft reply')
 click('Cancel')
 assert '/api/leads' not in calls
 click('Documents')
 t.fill('#docName','Receipt')
 t.fill('#docURL','https://example.com/private')
 click('Save reference')
 click('Domains')
 t.get_by_text('Receipt',exact=True).last.wait_for()
 click('Reports')
 t.fill('#rt1','00:00')
 t.get_by_role('button',name='Save schedule',exact=True).first.click()
 t.evaluate('dueReports()')
 assert t.evaluate("group('BusinessReport').length===1&&group('BusinessReport')[0].body.includes('0 distinct')")
 t.evaluate("go('Chat');grants.set('GmailSend',{token:'test',until:Date.now()+50000,email:'me@example.com'});startBusiness({kind:'mail',sender:'me@example.com',to:'test@example.com',mid:'<id@example.com>',subject:'Test',text:'ok',threadId:'123'})")
 t.route('**/api/claim',lambda r:r.fulfill(json=r.request.post_data_json))
 def gmail(r):
  writes.append(r.request.post_data_json)
  r.fulfill(json={'id':'sandbox-mail'})
 t.route('**/messages/send',gmail)
 assert len(writes)==2
 click('Confirm')
 t.get_by_text('Confirmed · Accepted',exact=False).last.wait_for()
 assert len(writes)==3
 t.evaluate('queue')
 assert 'private' not in t.evaluate('localStorage.ds')
 print('Test / Sandbox: social review, failed receipt, retry, published lookup, lead dedup/cancel, documents, scheduled report, Gmail confirmation passed')
