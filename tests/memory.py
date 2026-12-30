from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block',viewport=dict(width=390,height=844))
 t.set_default_timeout(4000)
 def serve(r):
  path=urlsplit(r.request.url).path
  if path.startswith('/api/'):
   assert path!='/api/chat'
   return r.fulfill(json={'sync':True,'ai':True})
  return r.fulfill(path='.web/'+(path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 def open_panel():
  t.goto('https://assistant.deepusiva.com/#chat')
  t.wait_for_selector('#unlock input')
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
  t.locator('.dsMore summary').click()
  t.locator('.threadPicker').get_by_text('Memory',exact=True).click()
 open_panel()
 for fact,shared in [('Short sentences',False),('Solar project',True)]:
  t.get_by_label('Memory text').fill(fact)
  if shared:
   t.get_by_label('Memory type').select_option('Project')
   t.locator('.shareFact').check()
  t.locator('.saveFact').click()
  t.locator('.fileReview section').get_by_text(fact,exact=False).wait_for()
 assert 'Short sentences' not in t.evaluate('localStorage.ds')
 t.reload()
 open_panel()
 assert t.evaluate('savedFacts(true).map(x=>x.title)')==['Solar project']
 assert 'Short sentences' in t.evaluate('personalContext("Hello")')
 assert 'Solar project' not in t.evaluate('personalContext("Hello")')
 assert 'Solar project' in t.evaluate('personalContext("solar")')
 t.get_by_text('Forget',exact=True).first.click()
 t.get_by_text('Confirm removal').click()
 t.get_by_text('Memory removed.',exact=False).wait_for()
 assert not t.evaluate('savedFacts(true).length')
 print('Memory smoke passed')
 b.close()
