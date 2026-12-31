from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=390,height=844),service_workers='block')
 t.set_default_timeout(15000)
 def serve(r):
  path=urlsplit(r.request.url).path
  if path=="/api/chat":raise AssertionError("Unexpected AI request")
  if path=="/api/meta/accounts":return r.fulfill(json={"accounts":[{"name":x,"id":x,"available":True,"instagram":{"id":x+"1","name":"user"+x}} for x in ["1","2"]]})
  if path=="/api/meta/inbox":return r.fulfill(json={"messages":[{"name":"Test","text":r.request.post_data_json["instagram"]}]})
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
 def ask(s):
  t.fill('#chatInput',s)
  t.evaluate('askBrain(true,true)')
 assert t.evaluate("timerDuration('sixty minutes')===3600 && timerDuration('twenty-five minutes')===1500")
 ask('Set a timer')
 ask('Ten minutes and thirty seconds.')
 card=t.locator('.timerCard').last
 assert '/timer/630#' in card.locator('a').get_attribute('href')
 card.get_by_text('Edit').click()
 assert card.locator('input').input_value()=='10 minutes 30 seconds'
 card.locator('input').fill('25 hours')
 card.get_by_text('Review').click()
 assert not card.locator('a').count()
 card.locator('input').fill('1 hour 5 minutes')
 card.get_by_text('Review').click()
 assert '/timer/3900#' in card.locator('a').get_attribute('href')
 card.get_by_text('Cancel').click()
 assert not t.locator('.timerCard').count()
 ask('Show my timers')
 assert '/timers#' in t.locator('#history article').last.locator('a').get_attribute('href')
 ask('Set an alarm tomorrow at seven am')
 assert t.evaluate('turns.at(-1).action.record.time')=='07:00'
 t.locator('.actionCard').get_by_text('Cancel').click()
 ask('Set an alarm for tomorrow')
 ask('The time was 10 p.m.')
 assert t.evaluate('turns.at(-1).action.record.time')=='22:00'
 t.locator('.actionCard').get_by_text('Confirm').click()
 t.locator('a[href*="/2200#Intent"]').wait_for()
 assert t.evaluate("group('Alarm').length")==1
 t.evaluate("""() => {
  window.lightSpeech=[]
  speechSynthesis.getVoices=()=>[{localService:true,lang:'en-IN'}]
  window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
  speechSynthesis.speak=u=>{lightSpeech.push(u.text);u.onend()}
 }""")
 for words,expected in [('Turn on the Mi light','turn on Mi light'),('Wipro light off','turn off Wipro light'),('Set realme light to 35%','set realme light to 35 percent')]:
  ask(words)
  panel=t.locator('#history .lightPanel').last
  assert panel.locator('.miDirect').is_visible()==('Mi light' in words)
  panel.get_by_text('Review command').click()
  assert t.locator('.lightReview strong').inner_text()=='Alexa, '+expected
  t.locator('.lightReview').get_by_text('Cancel').click()
  assert t.evaluate("lightSpeech.length")==0
 panel.get_by_text('Review command').click()
 t.locator('.lightReview').get_by_text('Speak to Alexa').click()
 assert t.evaluate('lightSpeech')==['Alexa, set realme light to 35 percent']
 assert t.evaluate("!lightRequest('turn on the Mi light and unlock door')&&!lightRequest('set Wipro light to 101%')")
 for question in ['Is my Mi light on?', 'How bright is the Mi bulb?', 'Check Mi light status']:
  ask(question)
  last=t.locator('#history article').last
  assert '/mi/status#Intent' in last.locator('a').get_attribute('href')
  assert not last.locator('.lightPanel').count()
 ask('Is my Wipro light off?')
 assert 'cannot read' in t.locator('#history article').last.inner_text()
 assert t.evaluate('lightSpeech')==['Alexa, set realme light to 35 percent']
 ask('Open Alexa')
 assert t.locator('#history article').last.locator('a[href*="/alexa#Intent"]').count()==1
 t.evaluate("go('Connections')")
 t.locator('.lightPanel').get_by_label('Light',exact=True).select_option(label='Wipro light')
 assert not t.locator('.miDirect').is_visible()
 t.locator('.lightPanel').get_by_label('Light',exact=True).select_option(label='Mi light')
 assert '/mi/status#Intent' in t.get_by_text('Check Mi light',exact=True).get_attribute('href')
 t.get_by_text('Instagram profiles',exact=True).click()
 t.get_by_text('Show Instagram profiles').click()
 t.locator('#igProfiles button').nth(1).click()
 t.get_by_text('Test · 21').wait_for()
 assert t.locator('#igProfiles button').count()==2
 print('Mobile alarm, smart home links and second Instagram inbox passed')
