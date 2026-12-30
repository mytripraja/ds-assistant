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
  t.locator('.threadPicker').get_by_text('Projects',exact=True).click()
 open_panel()
 t.evaluate("""()=>{
  for(const kind of ['Task','Document','CRM'])data.push({kind,id:crypto.randomUUID(),title:'My '+kind,date:day,module:'activities'})
  turns.push({role:'user',content:'Test chat'})
  validateVaultRows([{kind:'Memory',id:crypto.randomUUID(),title:'old'}])
 }""")
 t.get_by_text('New project',exact=True).click()
 t.get_by_label('Project name').fill('Solar')
 t.get_by_label('Share folder with CRM').check()
 t.get_by_text('Save project').click()
 for title in ['My Task','My Document','My CRM','Test chat']:
  t.get_by_label('Move '+title).select_option(label='Solar')
  t.wait_for_function("() => !document.querySelector('.fileReview select').disabled")
 assert t.evaluate("projectIndex(true).items.map(x=>x.title)")==['My CRM']
 assert t.evaluate("projectIndex(true).folders.length")==1
 assert 'Solar' not in t.evaluate('localStorage.ds')
 t.reload()
 open_panel()
 t.get_by_label('Project',exact=True).filter(visible=True).last.select_option(label='Solar')
 assert t.locator('.fileReview article').count()==4
 t.get_by_text('Edit project').click()
 t.get_by_text('Remove folder').click()
 t.get_by_text('Confirm removal and keep items').click()
 t.wait_for_function("() => !document.querySelector('.fileReview select').disabled")
 assert t.evaluate("projectIndex().items.every(x=>!x.folder)&&projectIndex().items.length===4")
 print('Project tests passed')
 t.unroute('**/*')
 def crm(r):
  path=urlsplit(r.request.url).path.strip('/') or 'index.html'
  if path=='link.js':
   return r.fulfill(content_type='text/javascript',body="""export async function api(path,q){
    if(path!=='projects')throw Error()
    return {folders:[{id:'demo',title:'Solar'}],items:[{ref:'record:test',type:'activities',title:'Call',folder:q.id||''}]}
   }""")
  return r.fulfill(path='apps/business/'+path)
 t.route('**/*',crm)
 t.goto('https://deepusiva-business.pages.dev/')
 t.locator('.dsMore summary').click()
 t.locator('#projects').click()
 t.get_by_label('Move Call').select_option(label='Solar')
 t.get_by_text('Saved in Assistant',exact=False).wait_for()
 assert t.get_by_label('Move Call').input_value()=='demo'
 print('CRM sandbox passed')
 b.close()
