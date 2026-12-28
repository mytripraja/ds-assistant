from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(14000)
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
   return r.fulfill(json={'email':'owner@example.org','sync':True,'ai':True})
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
 unlock()
 t.evaluate("go('Connections')")
 t.get_by_text('Diagnostics and email',exact=True).click()
 t.get_by_text('Draft email notification',exact=True).click()
 t.locator('.business').get_by_text('Cancel',exact=True).click()
 assert '/api/notify' not in calls and '/api/metric' not in calls
 chat('email notification: check tasks','Review before continuing')
 card=t.locator('.business').last
 card.get_by_text('Edit',exact=True).click()
 card.locator('textarea').fill('Review your tasks')
 card.get_by_text('Review changes',exact=True).click()
 assert '/api/notify' not in calls
 sent=[]
 def mock(r):
  sent.append(r.request.post_data_json)
  r.fulfill(json={'id':'mockreceipt'})
 t.route('**/api/notify',mock)
 card.get_by_text('Confirm',exact=True).click()
 t.get_by_text('mockreceipt',exact=True).wait_for()
 assert len(sent)==1 and sent[0]['text']=='Review your tasks' and sent[0]['approved']
 assert not errors,errors
 print('Sandbox notification cancel, edit, confirm, receipt and telemetry default passed')
 b.close()
