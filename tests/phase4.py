from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(service_workers='block')
 t.set_default_timeout(45000)
 errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
 calls=[]
 vault={}
 def serve(r):
  path=urlsplit(r.request.url).path
  if path.startswith('/api/'):
   calls.append(path)
   if path=='/api/vault':
    if r.request.method=='PUT':
     vault.update(etag=str(len(calls)),payload=r.request.post_data_json['payload'])
    return r.fulfill(json=vault)
   return r.fulfill(json={'sync':True,'ai':True})
  r.fulfill(path='.pages/'+(path.strip('/') or 'index.html'))
 t.route('**/*',serve)
 def unlock():
  t.goto('https://assistant.deepusiva.com/#devices')
  t.locator('#unlock').wait_for()
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
  t.locator('nav').get_by_text('Chat',exact=True).click()
 def chat(q,expected):
  t.locator('#chatInput').fill(q)
  t.locator('#chatInput').press('Enter')
  t.locator('#history article').last.get_by_text(expected).wait_for()
 t.add_locator_handler(t.locator('#ds-review'),lambda panel:panel.get_by_text('Confirm',exact=True).click())
 t.add_init_script("""window.spoken=[];window.cancelCount=0
 speechSynthesis.speak=u=>{spoken.push(u.text);window.last=u}
 speechSynthesis.cancel=()=>cancelCount++
 speechSynthesis.getVoices=()=>[{voiceURI:'India',lang:'en-IN',localService:true,name:'India'}]
 window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
 window.SpeechRecognition=class{start(){window.fallback=this}abort(){}}
 """)
 unlock()
 t.evaluate("""googleOK=true;window.Vosk={}
 window.handlers={}
 englishModel=async()=>({KaldiRecognizer:class{on(name,f){handlers[name]=f}remove(){}acceptWaveform(){}}})
 localSpeechDetector=async()=>null
 navigator.mediaDevices.getUserMedia=async()=>{
 const ctx=window.testCtx=new AudioContext()
 await ctx.resume()
 const dest=ctx.createMediaStreamDestination(),src=ctx.createOscillator(),g=window.gain=ctx.createGain()
 g.gain.value=.048;src.connect(g);g.connect(dest);src.start();return dest.stream}
 """)
 def click(label):t.get_by_role('button',name=label,exact=True).last.click()
 click('Settings')
 t.locator('label').filter(has_text='Auto-speak').locator('input').check()
 t.fill('#voiceWords','DS, MyTripRaja, Panchayat, Testword')
 click('Save vocabulary')
 assert t.evaluate("englishVoices()[0].lang==='en-IN' && !spokenSummary('**Short** https://example.com {secret}').includes('secret')")
 uploads=[]
 def groq(r):
  assert 'Testword' in r.request.headers['x-ds-vocabulary']
  uploads.append(1)
  if len(uploads)==1:return r.fulfill(json={'text':'Add a task to visit Panchayat office tomorrow'})
  r.fulfill(status=429,json={'error':'quota'})
 t.route('**/api/speech',groq)
 click('Hands-free mode')
 def until(expr):
  for _ in range(100):
   if t.evaluate(expr):return
   t.wait_for_timeout(100)
  raise Exception(expr,errors,uploads,t.evaluate("[spoken,document.querySelector(\"#clipBar\")?.innerText,turns.at(-1)]"))
 def ready():until("document.querySelector('#clipBar')?.dataset.phase==='ready'")
 ready()
 t.wait_for_timeout(1100)
 assert not uploads
 def wake():
  t.evaluate("""handlers.partialresult({result:{partial:'hey d s'}});gain.gain.value=.45""")
  t.wait_for_timeout(500)
  t.evaluate('gain.gain.value=.048')
 wake()
 until("spoken.some(x=>x.includes('Panchayat'))")
 ready()
 assert len(uploads)==1 and t.evaluate("group('Task').length===0")
 t.evaluate('last.onend()')
 until('!!voiceMode.ticket')
 assert t.evaluate("voiceMode.ticket.timeOnly")
 t.evaluate("handlers.result({result:{text:'tomorrow ten p m'}})")
 until("turns.at(-1).action?.record.time==='22:00'")
 assert t.evaluate("group('Task').length===0")
 t.evaluate('last.onend()')
 until('!!voiceMode.ticket')
 until("document.querySelector('#clipBar').innerText.includes('Say Confirm')")
 t.evaluate("handlers.result({result:{text:'yes please'}})")
 assert t.evaluate("group('Task').length===0")
 t.evaluate('readCard(turns.at(-1));last.onend()')
 until("document.querySelector('#clipBar').innerText.includes('Say Confirm')")
 t.evaluate("handlers.result({result:{text:'confirm'}})")
 until("group('Task').length===1")
 ready()
 t.evaluate("sayDS('testing speech')")
 wake()
 assert t.evaluate('!voiceMode.playing')
 until("!!window.fallback")
 t.evaluate("""fallback.onresult({results:[{isFinal:true,0:{transcript:'show my tasks'}}]})""")
 until("voiceMode.source==='Browser fallback'")
 assert t.evaluate("group('Task').length===1")
 click('Hands-free on · Stop')
 assert t.evaluate('!voiceMode.on&&!listener')
 assert not errors,errors
 print('Test / Sandbox: wake gate, fan noise endpoint, TTS interruption, exact card confirmation, vocabulary and 429 fallback passed')
