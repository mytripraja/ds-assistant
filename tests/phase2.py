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
 t.set_default_timeout(45000)
 t.add_locator_handler(t.locator('#ds-review'),lambda panel:panel.get_by_text('Confirm',exact=True).click())
 seen=[]
 def calendar(r):
  payload=r.request.post_data_json
  seen.append((r.request.method,payload['id']))
  r.fulfill(json=payload)
 t.route('https://www.googleapis.com/calendar/**',calendar)
 t.evaluate("grants.set('TaskCalendar',{email:'test@example.org',token:'fake',until:Date.now()+3600000});void 0")
 def nav(label):t.locator('nav').get_by_text(label,exact=True).click()
 for index,section in enumerate(['Domains','Vehicle','Rent','Solar','Billing']):
  nav(section)
  t.get_by_role('button',name='New '+section+' reminder').click()
  record=t.locator('.actionCard.draft')
  record.get_by_label('Task title').fill('Test '+section)
  record.get_by_label('Reminder date').fill(t.evaluate("offsetDate(day,2)"))
  record.get_by_label('Reminder time').fill('11:10')
  if section=='Rent':record.get_by_label('Rent amount').fill('720')
  approve()
  t.get_by_role('button',name='Add to Google Calendar').last.click()
  approve()
  nav(section)
  t.get_by_text('Test '+section,exact=True).first.wait_for()
  t.get_by_role('button',name='Edit reminder',exact=True).first.click()
  record.get_by_label('Task title').fill('Edited '+section)
  record.get_by_label('Reminder time').fill('12:20')
  if section=='Rent':record.get_by_label('Rent amount').fill('820')
  approve()
  assert seen[-2][0]=='POST' and seen[-1]==('PATCH',seen[-2][1]),seen
  assert t.evaluate("""s=>{
    const list=linkedTasks().filter(r=>r.section===s)
    const alarms=reminderPlan().filter(a=>a.title==='Edited '+s)
    return list.length===1&&list[0].title==='Edited '+s&&alarms.length===1&&alarms[0].time==='12:20'&&!reminderPlan().some(a=>a.title==='Test '+s)
   }""",section)
  nav('Tasks')
  t.get_by_text('Edited '+section,exact=True).first.wait_for()
  nav('Today')
  assert t.locator('.grid .card').first.locator('strong').inner_text()==str(index+1)
  if index>=2:assert '820' in t.locator('.grid .card').last.inner_text()
  print(section,'task, calendar, dashboard, reminder passed',flush=True)
 assert t.evaluate("pushTimes().length===2&&pushTimes().filter(t=>new Date(t).getHours()===12).length===1")
 assert t.evaluate("relevantMemory('my solar reminder').includes('Edited Solar')&&!relevantMemory('my solar reminder').includes('Edited Rent')")
 nav('Chat')
 t.get_by_role('button',name='New chat',exact=True).click()
 chat('my domain renewal is in January','domain name')
 t.evaluate("async()=>{await queue;localStorage.syncMode='yes';await syncNow()}")
 assert vault.get('payload') and 'domain renewal' not in str(vault)
 t.close()
 t=b.new_page(service_workers='block')
 t.set_default_timeout(45000)
 t.route('**/*',serve)
 t.on('pageerror',lambda e:print('error',e))
 unlock()
 t.evaluate("async()=>{await queue;localStorage.syncMode='yes';await syncNow()}")
 assert t.evaluate("linkedTasks().length")==5
 assert t.locator('.threadPicker option').count()==2
 t.locator('.threadPicker select').select_option(index=1)
 if 'domain name' not in t.locator('#history').inner_text():t.locator('.threadPicker select').select_option(index=0)
 chat('example.org','exact date')
 chat('15th','What time')
 assert 'example.org' in t.get_by_label('Task title').last.input_value()
 print('Cross-browser encrypted threads, relevant memory and slots passed')
 t.route('https://accounts.google.com/gsi/client',lambda r:r.fulfill(content_type='application/javascript',body="""window.google={accounts:{oauth2:{initTokenClient:args=>({requestAccessToken(){
  if(args.prompt!=='none')throw Error('expected silent renewal')
  args.callback({scope:args.scope,access_token:'mock-renewal',expires_in:3600})
 }})}}}"""))
 t.route('https://www.googleapis.com/oauth2/v2/userinfo',lambda r:r.fulfill(json={'email':'test@example.org'}))
 assert t.evaluate("async()=> (await renewCalendar('test@example.org')).token==='mock-renewal'")
 assert t.evaluate("async()=>{try{await renewCalendar('wrong@example.org')}catch(e){return e.message.includes('Reconnect')}}")
 t.route('https://www.googleapis.com/calendar/**',lambda r:r.fulfill(json={}))
 assert t.evaluate("""async()=>{
  grants.set('TaskCalendar',{email:'test@example.org',token:'fake',until:Date.now()+3600000})
  try{await writeCalendar({email:'test@example.org',record:{id:crypto.randomUUID(),title:'test',date:offsetDate(day,2),time:'10:30'}})}
  catch(e){return e.message.includes('Check the event')}
 }""")
 print('Silent grant renewal, account mismatch and missing event ID passed')
