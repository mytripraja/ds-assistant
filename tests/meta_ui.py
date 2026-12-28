from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=390,height=844),service_workers='block')
 t.set_default_timeout(60000)
 def serve(r):
  path=urlsplit(r.request.url).path
  if path.endswith("/services/Instagram"):return r.fulfill(status=403,json={"error":"No saved Meta access in this browser. Connect Meta on this device."})
  if path=="/test-authorization":return r.fulfill(body="Mock Meta")
  if path.endswith("/meta/start"):return r.fulfill(json={"url":"/test-authorization"})
  if path.startswith('/api/'):return r.fulfill(json={'sync':True,'ai':True})
  r.fulfill(path='.pages/'+(path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 t.goto('https://assistant.deepusiva.com/#chat')
 for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
 t.locator('#unlock button').click()
 t.locator('#chatInput').wait_for()
 t.wait_for_function("googleOK")
 t.evaluate("go('Connections')")
 t.evaluate("useService('Instagram')")
 panel=t.locator('#resultInstagram .metaPrompt')
 panel.wait_for()
 assert 'HTTP 403' not in panel.inner_text()
 for width in [320,390,1280]:
  t.set_viewport_size(dict(width=width,height=800))
  assert t.evaluate("""() => [...document.querySelectorAll('.connectionChoice input')].every(i=>{
    const r=i.getBoundingClientRect()
    return r.width===20 && r.left>=0 && i.parentElement.getBoundingClientRect().right<=innerWidth
  })""")
  assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth')
 panel.locator('input').check()
 assert t.locator('#rememberMeta').is_checked()
 with t.expect_request('**/api/meta/start') as req:
  panel.get_by_role('button',name='Connect Meta').click()
 assert req.value.post_data_json=={'remember':True}
 t.wait_for_url('**/test-authorization')
 print('Inline authorization and mobile/desktop alignment passed')
 b.close()
