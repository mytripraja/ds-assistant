from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 tab=b.new_page(service_workers='block')
 tab.set_default_timeout(4000)
 tab.route('**/*',lambda r:r.fulfill(path='dist/'+(r.request.url.split('/')[-1] or 'index.html')))
 tab.on('pageerror',lambda e:print('page error',e))
 tab.on('dialog',lambda d:d.accept())
 tab.goto('https://local.test/')
 for i in tab.locator('#unlock input').all():i.fill('test-only-12345678')
 tab.locator('#unlock button').click()
 errors=[]
 tab.on('pageerror',lambda e:errors.append(str(e)))
 for w in [320,390,768,1024,1440]:
  tab.set_viewport_size({'width':w,'height':850})
  for name in tab.evaluate('tabs'):
   tab.evaluate('p=>go(p)',name)
   if w in [390,1440] and name in ['Today','Billing','Tasks','Expenses']:tab.screenshot(path=f'/tmp/{name}{w}.png')
   if tab.evaluate('document.documentElement.scrollWidth>innerWidth'):errors.append((w,name))
  if w<850:
   tab.locator('.moreKey').click()
   tab.locator('nav').get_by_text('Billing',exact=True).click()
   assert tab.evaluate('page==="Billing"')
 assert not errors,errors
 b.close()
