from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(45000)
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
 prompts=[]
 t.add_locator_handler(t.locator('#ds-review'),lambda panel:panel.get_by_text('Confirm',exact=True).click())
 def provider(r):
  prompts.append(r.request.post_data_json['message'])
  r.fulfill(json={'answer':'Provider received the question'})
 t.route('**/api/chat',provider)
 unlock()
 assert t.url.endswith('#chat')
 chat('Remind me to call Ravi tomorrow at 12:00 PM and 4:00 PM','Review your task')
 assert t.evaluate("data.filter(x=>x.kind==='Task').length")==0
 def confirm():
  card=t.locator('.actionCard.draft').first
  card.get_by_text('Confirm',exact=True).click()
  t.wait_for_function("!document.querySelector('.actionCard.pending')")
  assert not t.locator('.actionCard.failed').count(),t.inner_text('#history')
 confirm()
 confirm()
 assert t.evaluate("data.filter(x=>x.kind==='Task').map(x=>[x.title,x.time]).sort()")==[['call Ravi','12:00'],['call Ravi','16:00']]
 chat('Schedule an event for supplier visit tomorrow at 3 pm','Review your Planner event')
 confirm()
 chat('Add a note: packing boxes','Review your Planner notepad')
 t.locator('.draft').get_by_text('Edit',exact=True).click()
 t.get_by_label('Note text').fill('More packing boxes')
 confirm()
 chat('Note: discard this','Review your Planner notepad')
 t.locator('.draft').get_by_text('Cancel',exact=True).click()
 assert not t.evaluate("data.some(x=>x.title==='discard this')")
 t.evaluate("add({kind:'Routine',title:'Water plants',date:day,time:'07:00'});void 0")
 chat('Can you summarize my priorities?','Provider received')
 assert all(x in prompts[-1] for x in ['Water plants','call Ravi']),prompts
 t.locator('#includeReply').uncheck()
 chat('Can you explain priorities?','Provider received')
 assert 'Water plants' not in prompts[-1] and 'call Ravi' not in prompts[-1]
 t.evaluate('async()=>{await queue}')
 for route,expected in [('tasks','call Ravi'),('notes','More packing boxes'),('planner','supplier visit'),('routines','Water plants'),('devices','Phone and PC'),('chat','Provider received')]:
  t.evaluate("location.hash='"+route+"'")
  t.wait_for_function("page.toLowerCase()==='"+('transfer' if route=='devices' else route)+"'")
  t.reload()
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
  t.locator('body').get_by_text(expected).first.wait_for()
  assert t.url.endswith('#'+route)
  if route=='tasks':
   assert t.evaluate("group('Task').filter(r=>r.title==='call Ravi').map(r=>r.time).sort()")==['12:00','16:00']
  if route=='planner':assert 'More packing boxes' in t.inner_text('body')
 assert t.evaluate("explicitDraft('save vendor address in my notes').record.title")=='vendor address'
 assert t.evaluate("explicitDraft('set reminders at twelve pm and four pm to call Ravi').map(a=>a.record.time)")==['12:00','16:00']
 t.route('**/api/vault',lambda r:r.abort('failed'))
 t.evaluate("async()=>{localStorage.syncMode='yes';await syncNow();go('Transfer')}")
 assert 'GET /api/vault · no HTTP response' in t.inner_text('[data-detail]')
 t.route('**/api/vault',lambda r:r.fulfill(status=401,json={'code':'expired'}))
 t.evaluate('async()=>{await syncNow()}')
 assert 'GET /api/vault · HTTP 401 · expired' in t.inner_text('[data-detail]')
 assert not errors,errors
 print('Multi-time tasks, events, notes, edits, cancellation, context and five routes passed')
 t.unroute_all(behavior='wait')
 b.close()
