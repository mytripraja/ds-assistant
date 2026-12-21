# Run with Playwright and Chromium. Only synthetic pages, no real accounts.
from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile,shutil
with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
 ext=Path(d)/'link'
 shutil.copytree('inbox-extension',ext)
 hosts=['mail.google.com','web.whatsapp.com','mail.zoho.in','app.titan.email']
 c=p.chromium.launch_persistent_context(d+'/profile',executable_path='/usr/bin/chromium',headless=True)
 c.set_default_timeout(4000)
 # This environment disables unpacked extensions. Simulate only the Chrome messaging transport.
 mail='<div role="row"><span class="subject">Invoice sample</span></div>'
 pages=dict(zip(hosts,['<table><tr class=zA><td email="test@example.org"><span class=bog>Invoice sample</span></td></tr></table>','<div id=pane-side><div role=row><span title="Alex">Invoice sample</span></div></div>',mail,mail]))
 pages['assistant.deepusiva.com']='<div id=dsLink></div><textarea id=inBody></textarea><input id=inSender><input id=inChannel>'
 from urllib.parse import urlparse
 c.route('https://**/*',lambda r:r.fulfill(content_type='text/html',body=pages.get(urlparse(r.request.url).hostname,'')))
 ds=c.new_page()
 ds.goto('https://assistant.deepusiva.com/')
 active={}
 def relay(msg):
  if msg['type']=='disconnect':
   active.clear()
   return []
  if not active:return []
  return [dict(id=1,name=active['name'],rows=active['rows'])]
 ds.expose_function('relay',relay)
 ds.evaluate("window.chrome.runtime={sendMessage:window.relay}")
 ds.add_script_tag(path=str(ext/'bridge.js'))
 for host,name in zip(hosts,['Gmail','WhatsApp Web','Zoho Mail India','Titan Mail']):
  tab=c.new_page()
  tab.goto('https://'+host+'/')
  tab.evaluate("window.chrome.runtime={id:'test',getURL:x=>x,onMessage:{addListener:fn=>window.handler=fn}}")
  tab.add_script_tag(path=str(ext/'reader.js'))
  active.update(name=name,rows=tab.evaluate("""name=>{
   let result
   const send=msg=>handler(msg,{id:'test',url:'popup.html'},x=>result=x)
   send({type:'init',name,site:location.origin,token:'ok'})
   send({type:'read',token:'ok'})
   return result
  }""",name))
  print(name,active['rows'])
  ds.bring_to_front()
  ds.get_by_text('Refresh',exact=True).click()
  ds.get_by_text('Invoice sample').click()
  assert ds.locator('#inBody').input_value()=='Invoice sample'
  ds.locator('#inBody').fill('')
  ds.locator('#inSender').fill('')
  ds.get_by_text('Disconnect',exact=True).click()
  ds.get_by_text('Extension ready',exact=False).wait_for()
  tab.close()
 c.close()
