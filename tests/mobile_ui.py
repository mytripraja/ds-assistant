from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=390,height=844),service_workers='block')
 t.set_default_timeout(60000)
 def serve(r):
  path=urlsplit(r.request.url).path
  if path.startswith('/api/'):return r.fulfill(json={'sync':True,'ai':True})
  r.fulfill(path='.pages/'+(path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 t.goto('https://assistant.deepusiva.com/#chat')
 for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
 t.locator('#unlock button').click()
 t.locator('#chatInput').wait_for()
 t.emulate_media(reduced_motion='reduce')
 t.fill('#chatInput','Remind me to call Ravi tomorrow at 12 PM and 4 PM')
 t.press('#chatInput','Enter')
 t.locator('.actionCard').nth(1).wait_for()
 for width,height in [(320,568),(360,740),(390,844),(768,900),(1024,768),(1280,800)]:
  t.set_viewport_size(dict(width=width,height=height))
  t.evaluate("""() => {
   document.body.classList.toggle('light',innerWidth%3===0)
   document.querySelector('[data-sync]').textContent='Sync incomplete · Decrypt vault · GET /api/vault · HTTP 200 · open Devices'
  }""")
  result=t.evaluate("""() => {
   const box=s=>document.querySelector(s).getBoundingClientRect()
   const buttons=[...document.querySelectorAll('.composeBar button')]
   return [document.documentElement.scrollWidth<=innerWidth,
    box('.compose').bottom <= (innerWidth<=850?box('nav').top:innerHeight),
    Math.max(...buttons.map(b=>b.offsetTop))-Math.min(...buttons.map(b=>b.offsetTop))<4,
    box('#history').height>=100,box('.actionCard').right<=innerWidth]
  }""")
  print(width,result,flush=True)
  assert all(result)
 b.close()
