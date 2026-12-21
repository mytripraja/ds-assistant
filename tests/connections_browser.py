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
 t.evaluate("googleOK=true")
 t.locator('#chatInput').fill('Show my Gmail')
 t.locator('#chatInput').press('Enter')
 assert t.locator('#resultGmail').is_visible() or t.locator('article.highlight').count()==1
 t.evaluate("""async()=>{
  grants.set('Gmail',{token:'mock',email:'test@example.com',until:Date.now()+50000})
  googleRead=async (_,url)=>url.includes('format=metadata')?{payload:{headers:[{name:'From',value:'client@example.com'},{name:'Subject',value:'<b>Invoice</b>'}]},snippet:'Please call'}:{messages:[{id:'test'}]}
  await useService('Gmail')
 }""")
 assert not t.locator('#resultGmail b').count()
 t.get_by_text('Review in Inbox').click()
 assert t.locator('#inSender').input_value()=='client@example.com'
 assert 'Invoice' in t.locator('#inBody').input_value()
 assert not sent
 b.close()
