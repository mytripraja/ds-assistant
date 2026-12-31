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
 def approve():
  t.get_by_role('button',name='Confirm',exact=True).last.click()
  t.locator('#history article').last.locator('.actionCard.local,.actionCard.confirmed').wait_for()
 unlock()
 t.set_viewport_size({'width':390,'height':844})
 t.evaluate("turns.push({role:'user',content:'Plan a visit'},{role:'assistant',content:'Karnataka Bank'});updateChat()")
 t.get_by_text('History',exact=True).click()
 t.get_by_label('Search chats').fill('karnataka')
 t.get_by_label('Conversation actions').click()
 t.get_by_text('Rename',exact=True).click()
 t.get_by_label('Chat title').fill('Bank visit')
 t.get_by_text('Save',exact=True).last.click()
 t.get_by_label('Conversation actions').click()
 t.get_by_text('Pin',exact=True).click()
 assert t.evaluate("turns[0].chatPinned && turns[0].chatTitle==='Bank visit'")
 t.get_by_label('Close history').click()
 t.get_by_text('Retry draft',exact=True).click()
 assert t.locator('#chatInput').input_value()=='Plan a visit'
 assert t.evaluate("turns.length===2 && !localStorage.ds.includes('Bank visit')")
 t.locator('#chatInput').fill('')
 t.locator('#chatInput').blur()
 t.get_by_text('New chat',exact=True).click()
 t.get_by_text('History',exact=True).click()
 t.locator('.chatLibrary button').filter(has_text='Bank visit').first.click()
 t.locator('#history article').last.wait_for()
 assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 print('History, message search, pin, rename, draft retry and mobile thread switching passed')
 b.close()
