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
 requests=[]
 t.add_locator_handler(t.locator('#ds-review'),lambda panel:panel.get_by_text('Confirm',exact=True).click(),no_wait_after=True)
 unlock()
 def provider(r):
  q=r.request.post_data_json
  requests.append(q)
  current=q['message'].split('Follow-up: ')[-1]
  if 'handle' in current:
   assert q['readOnly']
   return r.fulfill(json={'answer':'I can manage tasks.'})
  if 'overview' in current:
   if not q.get('results'):return r.fulfill(json={'calls':[{'name':'get_records','args':{'module':'tasks','query':'Ravi'}}]})
   assert len(q['results'][0]['records'])==2
   return r.fulfill(json={'answer':'Two calls to Ravi.'})
  return r.fulfill(json={'calls':[{'name':'propose_note','args':{'content':'Meeting papers','permanent':True}},{'name':'propose_planner_event','args':{'event_name':'Team meeting','date':'2099-01-03','time':'14:00'}}]})
 t.route('**/api/chat',provider)
 chat('What are the tasks you can handle?','I can manage tasks')
 assert not t.locator('.actionCard').count()
 chat('Remind me to call Ravi tomorrow at 12 PM and 4 PM','Review your task')
 cards=t.locator('.actionCard.draft')
 assert cards.count()==2 and not t.evaluate("group('Task').length")
 for i in [1,2]:
  cards.first.get_by_text('Confirm',exact=True).click()
  assert t.evaluate("group('Task').length")==i
 chat('What are my tasks for tomorrow?','Ravi')
 assert len(requests)==1
 chat('Give me an overview of my priorities','Two calls to Ravi')
 assert any('Ravi' in row['title'] for row in requests[-1]['context'])
 chat('Pencil in a meeting and jot down the papers','Please review')
 assert cards.count()==2 and not t.evaluate("group('Memo').length+group('Event').length")
 cards.first.get_by_text('Confirm',exact=True).click()
 cards.first.get_by_text('Cancel',exact=True).click()
 assert t.evaluate("group('Memo').length===1&&!group('Event').length")
 chat('My task at tomorrow I want to go to Karnataka Bank.','What time should I remind you?')
 assert cards.count()==1 and t.evaluate("group('Task').length")==2
 chat('The time was 10 p.m.','10:00 PM')
 assert cards.count()==1 and t.evaluate("turns.at(-1).action.record.time")=='22:00'
 assert t.evaluate("group('Task').length")==2
 chat('tomorrow 10 pm','10:00 PM')
 assert cards.count()==1
 cards.first.get_by_text('Confirm',exact=True).click()
 assert t.evaluate("group('Task').filter(r=>r.title.includes('Karnataka Bank')&&r.time==='22:00'&&r.date===offsetDate(day,1)).length")==1
 print('Karnataka Bank follow-up time and single save passed')
 assert not errors,errors
 print('Capability question, tomorrow lookup, two separate approvals, local tool follow-up and proposal cards passed')
 b.close()
