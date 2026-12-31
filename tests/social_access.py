from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=390,height=844),service_workers='block')
 t.set_default_timeout(15000)
 def serve(r):
  path=urlsplit(r.request.url).path
  if path=="/api/chat":raise AssertionError("Unexpected AI request")
  if path.endswith("/services/Facebook"):return r.fulfill(json={"account":"Example","rows":[]})
  if path.endswith("/services/MetaAds"):return r.fulfill(status=403,json={"error":"No saved Meta access"})
  if path.endswith("/meta/subscription"):return r.fulfill(json={"state":"Messages disabled"})
  if path.endswith("/leads"):return r.fulfill(json={"test":True,"leads":[]})
  if path.endswith("/services/Instagram"):return r.fulfill(status=403,json={"error":"No saved Meta access in this browser. Connect Meta on this device."})
  if path=="/test-authorization":return r.fulfill(body="Mock Meta")
  if path.endswith("/meta/start"):return r.fulfill(json={"url":"/test-authorization"})
  if path.startswith('/api/'):return r.fulfill(json={'sync':True,'ai':True})
  r.fulfill(path='.pages/'+(path.strip('/') or 'index.html'))
 t.on('pageerror',lambda e:print(str(e)[:120]))
 t.route('**/*',serve)
 t.goto('https://assistant.deepusiva.com/#chat')
 for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
 t.locator('#unlock button').click()
 t.locator('#chatInput').wait_for()
 t.wait_for_function("googleOK")
 t.fill('#chatInput','Can you handel my face book account or Instagram account?')
 t.evaluate('askBrain(true,true)')
 assert 'professional Instagram' in t.inner_text('#history')
 t.click('#history button:has-text("Check connections")')
 t.locator("#socialResults strong").filter(has_text="of 6").wait_for()
 for word in ['0 recent conversations','No saved Meta access','Connect Meta Ads','Messages disabled','No incoming messages']:
  assert word in t.inner_text('#socialResults'),t.inner_text('#socialResults')
 assert t.locator("#socialResults [data-state=ok]").count()==1
 assert "5 of 6" in t.inner_text("#socialResults strong")
 t.route("**/api/leads",lambda r:r.fulfill(json={"test":True,"leads":[{"at":1700000000000,"text":"private body"}]}))
 t.locator("#socialResults section").last.get_by_role("button",name="Retry").click()
 t.locator("#socialResults strong").filter(has_text="4 of 6").wait_for()
 assert "Latest" in t.inner_text("#socialResults") and "private body" not in t.inner_text("#socialResults")
 t.locator("#socialResults").get_by_text("Webhook setup").click()
 assert t.locator(".metaPanel details").evaluate("e=>e.open")
 t.evaluate("useService('MetaAds')")
 t.evaluate("window.crmLinked=()=>true")
 with t.expect_request('**/api/meta/start') as req:
  t.click('#resultMetaAds .metaPrompt button')
 assert req.value.post_data_json['adsOnly']
 assert t.url.endswith('#connections')
 b.close()
 print('Talk, six checks and dedicated Ads login passed')
