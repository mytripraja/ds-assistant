from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from uuid import uuid4
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 vault={}
 def serve(r):
  path=urlsplit(r.request.url).path
  if path=='/api/vault':
   if r.request.method=='PUT':
    item=r.request.post_data_json
    if item.get('etag')!=vault.get('etag'):return r.fulfill(status=409,json={})
    vault.update(etag=str(uuid4()),payload=item['payload'])
   return r.fulfill(json=vault or dict(etag=None,payload=None))
  if path=='/api/status':return r.fulfill(json=dict(sync=True,setup=dict(Notion=False,Postiz=False,Meta=True)))
  r.fulfill(path='.pages/'+(path.strip('/') or 'index.html'))
 def open_ds(width):
  t=b.new_page(service_workers='block',viewport=dict(width=width,height=850))
  t.set_default_timeout(20000)
  t.route('**/*',serve)
  t.goto('https://assistant.deepusiva.com/#devices')
  t.locator('#unlock').wait_for()
  if not vault:t.locator('#startSync').select_option('yes')
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
  t.locator("[data-receipt]").filter(has_text="Last cloud version").wait_for()
  return t
 pc=open_ds(1300)
 phone=open_ds(390)
 phone.evaluate("go('Notes')")
 pc.evaluate("async()=>{add({kind:'Memo',date:day,title:'Check sync'});await queue;await syncNow()}")
 phone.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
 phone.get_by_text('Check sync',exact=True).first.wait_for()
 phone.evaluate("go('Transfer')")
 assert phone.inner_text('[data-receipt]')==pc.inner_text('[data-receipt]')
 assert 'Check sync' not in str(vault)
 phone.evaluate("""async()=>{rememberPreviews(true);const g={token:"private-preview",email:"test@example.org",until:Date.now()+60000};installPreview("Gmail",g);await savePreview("Gmail",g);grants.clear();await restorePreviews()}""")
 assert phone.evaluate("""grants.get("Gmail").token==="private-preview" && !sessionStorage["dsPreview.Gmail"].includes("private-preview")""")
 phone.evaluate("grants.set('Gmail',{token:'mock',until:Date.now()+360000,email:'test@example.org'});go('Connections')")
 assert 'Notion, Postiz' in phone.inner_text('[data-setup]')
 phone.route('https://gmail.googleapis.com/**',lambda r:r.fulfill(status=401,json={'error':{'status':'UNAUTHENTICATED'}}))
 phone.evaluate("async()=>await useService('Gmail')")
 assert '401' in phone.inner_text('#resultGmail') and phone.evaluate("!grants.has('Gmail')")
 print('Encrypted foreground sync, version match, setup flags and Gmail expiry passed')
 b.close()
