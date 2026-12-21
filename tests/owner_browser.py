from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(5000)
 allowed=False
 sent=[]
 def serve(r):
  name=r.request.url.split('/')[-1]
  if '/api/' in r.request.url:
   if r.request.method=='POST':sent.append(name)
   return r.fulfill(status=200 if allowed else 401,json={'sync':allowed,'ai':allowed})
  r.fulfill(path='dist/'+(name or 'index.html'))
 t.route('**/*',serve)
 t.goto('https://assistant.deepusiva.com/')
 t.get_by_text('Verify this device').wait_for()
 assert not t.locator('#unlock').count()
 def unlock():
  t.locator('#unlock').wait_for()
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
 allowed=True
 t.reload()
 t.locator('#unlock').wait_for()
 allowed=False
 unlock()
 t.get_by_text('Verify this device').wait_for()
 assert not t.evaluate('localStorage.ds')
 allowed=True
 t.reload()
 unlock()
 t.locator('nav button').first.wait_for()
 t.evaluate('queue')
 assert t.evaluate('!!localStorage.ds')
 allowed=False
 t.reload()
 unlock()
 t.locator('nav').get_by_text('Chat',exact=True).click()
 for q,reply in [('hi','Vanakkam'),('how are you','doing well')]:
  t.locator('#chatInput').fill(q)
  t.locator('#chatInput').press('Enter')
  assert reply in t.locator('#history').inner_text()
 t.get_by_text('Voice and account',exact=True).click()
 t.get_by_text('Test microphone',exact=True).click()
 t.locator('#clipBar audio').wait_for(timeout=9000)
 assert not sent
 t.get_by_text('Clear test').click()
 assert not t.locator('#clipBar audio').count()
 t.evaluate("go('Connections')")
 assert t.locator('#serviceGrid article').count()==14
 t.evaluate("go('Chat')")
 assert 'offline' not in t.locator('main').inner_text().lower()
 t.evaluate("go('Planner')")
 for kind,fields,expected in [("TripBudget",["Goa","2027-01-01","2","2","5000","1000"],"1,000"),("ComparePlans",["WiFi","12","0","500","100","400"],"B saves"),("SavingPlan",["Bike","8000","2000","6"],"1,000")]:
  f=t.locator("[data-desk="+kind+"]")
  f.locator("..").locator("summary").click()
  for i,v in zip(f.locator("input").all(),fields):i.fill(v)
  f.locator("button.on").click()
  assert expected in f.locator("..").locator("[role=status]").inner_text()
 b.close()
