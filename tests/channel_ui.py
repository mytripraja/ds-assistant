from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=390,height=844))
 t.set_default_timeout(45000)
 def serve(r):
  path=urlsplit(r.request.url).path
  if path=='/link.js':return r.fulfill(content_type='text/javascript',body="""export async function api(path,q){
 if(path==='services/WhatsApp')return {rows:['Test Number']}
 if(path==='meta/subscription')return {state:'Messages disabled'}
 if(path==='reply-draft'){window.draftRequest=q;return {draft:'Mock draft'}}
 if(path==='leads'){if(q)throw Error('Unexpected send');return {leads:window.incoming||[],test:true}}
 if(path==='services/AdsCheck')return {rows:['ads_management · Granted','ads_read · Granted']}
 if(q.action==='list')return {ads:[{name:'Mock ad',id:'1',status:'PAUSED',adset_id:'2'}],sets:[{id:'2',name:'Set'}],creatives:[]}
 if(q.approved){window.mock=q;return {id:'1',status:'ACTIVE',effective:'IN_REVIEW'}}
 return {accounts:[{name:'Test account',id:'act_1',currency:'INR'}]}
 }""")
  return r.fulfill(path='apps/business/'+(path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 t.goto('https://deepusiva-business.pages.dev/#whatsapp')
 t.evaluate("document.querySelector('#start').hidden=true;dispatchEvent(new Event('linked'))")
 t.get_by_text('Copy URL').wait_for()
 t.get_by_text('Meta webhook · Messages disabled').wait_for()
 assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 t.evaluate("window.incoming=[{id:'1',name:'Customer',text:'Price?',from:'12345678',at:Date.now()}]")
 t.locator('#refresh').click()
 t.get_by_text('Draft with AI',exact=True).click()
 t.get_by_label('Customer text for AI').fill('Edited inquiry')
 t.get_by_text('Generate draft',exact=True).click()
 t.get_by_text('Review the draft above. Nothing sent.').wait_for()
 assert t.get_by_label('Suggested reply').input_value()=='Mock draft'
 assert t.evaluate("window.draftRequest.text==='Edited inquiry' && !window.draftRequest.to")
 t.locator('a[href="#ads"]').click()
 t.get_by_text('Load ads').click()
 t.get_by_text('Run',exact=True).click()
 t.get_by_text('Cancel',exact=True).click()
 assert not t.evaluate('window.mock')
 t.get_by_text('Run',exact=True).click()
 t.get_by_text('Confirm',exact=True).click()
 t.get_by_text('Confirmed · 1',exact=False).wait_for()
 assert t.evaluate('window.mock.approved')
 print('Mobile WhatsApp setup and ad confirmation/cancellation passed')
 b.close()
