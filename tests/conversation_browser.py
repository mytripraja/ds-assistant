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
 tab.get_by_text('Chat',exact=True).first.click()
 def start():
  tab.get_by_text('Start conversation',exact=True).click()
 def ask(text):
  tab.locator('#talkInput').fill(text)
  tab.locator('#talkInput').press('Enter')
  return tab.locator('#talkLog').inner_text()
 start()
 assert 'Vanakkam' in ask('Hello, how are you?')
 ask('Daily report')
 ask('What about yesterday?')
 assert 'Same amount' in ask('Compare them')
 ask('wifi bill remind pannu')
 ask('naalaiku kaalai 9 manikku')
 assert tab.evaluate('talk.review.record.time')=='09:00'
 tab.locator('#talkReview').get_by_text('Discard').click()
 assert tab.evaluate('talk.review===null && talk.topic==="spending"')
 assert 'Who should' in ask('Draft an email')
 assert 'What should' in ask('test at example dot com')
 ask('Please call tomorrow.')
 assert tab.locator('#talkTitle').input_value()=='test@example.com'
 tab.locator('#talkReview').get_by_text('Discard').click()
 assert 'When?' in ask('Remind me to pay Wi-Fi bill')
 ask('Tomorrow at nine AM')
 tab.get_by_text('Save and open Tasks').click()
 assert tab.evaluate('talk===null && page==="Tasks"')
 assert 'Wi-Fi' in tab.locator('body').inner_text()
 tab.evaluate('''async()=>{
  window.sent=[]
  api=async(path,method,body)=>{if(path==='status')return {ai:true};sent.push(body.message);return {answer:"sample reply"}}
  cloudAI=true;provider="Gemini";turns=[];go('Chat')
  for(const q of ['Explain rain','Explain snow','Compare']){
   if(q==='Compare')document.querySelector('#includeReply').checked=true
   document.querySelector('#chatInput').value=q
   await askBrain()
  }
 }''')
 assert tab.evaluate('sent')==['Explain rain','Explain snow','Previous answer: sample reply\nFollow-up: Compare']
 b.close()
