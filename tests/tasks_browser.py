from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(5000)
 t.on('pageerror',lambda e:print('error',e))
 calls=[]
 vault={}
 def serve(r):
  path=urlsplit(r.request.url).path
  if path.startswith('/api/'):
   calls.append(path)
   if path=='/api/vault':
    if r.request.method=='PUT':
     vault.update(etag='saved',payload=r.request.post_data_json['payload'])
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
 unlock()
 chat('tomorow i want to go to panchate office','What time should I')
 t.get_by_role('button',name='View tasks').click()
 t.get_by_text('go to panchate office',exact=True).wait_for()
 t.goto('about:blank')
 unlock()
 chat('what is my tomorow task','go to panchate office')
 chat('tomorrow i want to inspect the building','What should I put')
 t.get_by_role('button',name='Review task').click()
 form=t.locator('form[data-kind="Task"]')
 assert form.locator('[name=title]').input_value()=='inspect the building'
 assert form.locator('[name=date]').input_value()==t.evaluate('offsetDate(day,1)')
 form.get_by_role('button',name='Add task').click()
 t.get_by_text('inspect the building',exact=True).wait_for()
 t.evaluate('queue')
 t.goto('about:blank')
 unlock()
 chat('what do I have planned for tomorrow?', 'inspect the building')
 chat('“What is my tomorrow task?”','What time should I')
 chat('10:15 am','10:15')
 t.evaluate("grants.set('TaskCalendar',{token:'fake',email:'test@example.com',until:Date.now()+60000});void 0")
 t.on('dialog',lambda d:d.accept())
 events=[]
 def calendar(r):
  events.append(r.request.post_data_json)
  r.fulfill(json={'id':'test'})
 t.route('https://www.googleapis.com/calendar/**',calendar)
 t.get_by_role('button',name='Add to Google Calendar').last.click()
 t.get_by_text('Added to Google Calendar',exact=False).last.wait_for()
 assert events[0]['reminders']['overrides']==[{'method':'popup','minutes':0}]
 assert t.evaluate("dueAlerts(offsetDate(day,1),'10:15').length")>0
 assert '/api/chat' not in calls
 t.evaluate("async()=>{await queue;localStorage.syncMode='yes';await syncNow()}")
 assert vault.get('payload') and 'panchate' not in str(vault)
 t.close()
 t=b.new_page(service_workers='block')
 t.set_default_timeout(3000)
 t.route('**/*',serve)
 unlock()
 t.locator('nav').get_by_text('Tasks',exact=True).click()
 draft=t.locator('form[data-kind=Task] [name=title]')
 draft.fill('keep this draft')
 t.evaluate("async()=>{await queue;localStorage.syncMode='yes';await syncNow()}")
 assert draft.input_value()=='keep this draft'
 t.get_by_text('go to panchate office',exact=True).wait_for()
 print('Chat, Tasks and vault reload passed')
