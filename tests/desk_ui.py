from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from datetime import datetime,timezone
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':320,'height':680},service_workers='block')
 t.set_default_timeout(60000)
 sent=[]
 def serve(r):
  path=urlsplit(r.request.url).path
  if path=='/api/meta/accounts':return r.fulfill(json={'accounts':[{'name':'Office','id':'1','available':True,'instagram':{'name':'test','id':'22'}}]})
  if path=='/api/meta/inbox':return r.fulfill(json={'messages':[{'name':'Test','from':'4','at':datetime.now(timezone.utc).isoformat(),'text':'price?','id':'m1','canReply':True}]})
  if path=='/api/meta/reply':
   sent.append(r.request.post_data_json)
   return r.fulfill(json={'id':'mock-id'})
  if path=='/api/services/AdsCheck':return r.fulfill(json={'rows':['ads_read · Missing']})
  return r.fulfill(path='.pages'+path+('index.html' if path.endswith('/') else ''))
 t.route('**/*',serve)
 t.goto('https://assistant.deepusiva.com/desk/')
 t.get_by_text('Instagram inbox').click()
 t.get_by_text('Edit',exact=True).click()
 t.locator('textarea').fill('Test')
 assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not sent
 t.get_by_text('Confirm',exact=True).click()
 t.get_by_text('Accepted by provider',exact=False).wait_for()
 assert len(sent)==1 and sent[0]['approved'] and sent[0]['text']=='Test'
 t.get_by_text('Meta Ads',exact=True).click()
 t.get_by_text('ads_read · Missing').wait_for()
 b.close()
 print('Mobile inbox, draft, approval and Ads diagnostics passed')
