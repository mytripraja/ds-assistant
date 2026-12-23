from playwright.sync_api import sync_playwright
import http.server,threading,os
import subprocess,tempfile
# Run after node cloud/pages-build.mjs with Chromium, Playwright and FFmpeg (flite).
tmp=tempfile.TemporaryDirectory()
audio=tmp.name+'/wake.wav'
subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i',"flite=text='hey dee ess how are you':voice=slt,adelay=2500,apad=pad_dur=5",'-f','lavfi','-i',"flite=text='how are you today':voice=slt,apad=pad_dur=3",'-filter_complex','[0:a][1:a]concat=n=2:v=0:a=1','-ar','44100','-ac','1',audio],check=True)
os.chdir('.pages')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-file-for-fake-audio-capture='+audio,'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 t=b.new_page()
 t.on('pageerror',lambda x:print('error',x))
 t.on('dialog',lambda x:x.accept())
 def speech(r):
  assert r.request.headers['x-ds-language']=='en'
  assert t.evaluate('track.readyState')=='ended'
  r.fulfill(json={'text':'Hey DS, how are you?'})
 t.route('**/api/speech',speech)
 t.route('**/api/chat',lambda r:r.fulfill(json={'answer':'Fine'}))
 t.route('**/fixture',lambda r:r.fulfill(content_type='text/html;charset=utf-8',body='<main></main>'));t.goto('http://127.0.0.1:%s/fixture'%srv.server_port)
 t.set_content("""<main><div id=history></div><div id=clipBar></div><textarea id=chatInput></textarea><select id=speechLang><option>auto</option></select><button onclick="startHandsFree()">Start</button></main><script>let autoRead=false,locked=false,page='Chat',chatBusy=false,provider='Groq',googleOK=true,listener,turns=[];const $=s=>document.querySelector(s);function stopAudio(){listener?.abort()}</script>""")
 for f in ['laptop.js','services.js']: t.add_script_tag(url='/'+f)
 t.evaluate('''const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia=async o=>{const s=await gum(o);window.track=s.getAudioTracks()[0];return s};void 0''')
 t.evaluate('''window.scores=[];const detect=localSpeechDetector;localSpeechDetector=(signal,report)=>detect(signal,p=>{scores.push(p);report(p)});void 0''')
 t.click('button')
 try:
  t.wait_for_function("document.body.innerText.includes('in one go')",timeout=15000)
  print(t.inner_text('body'))
  t.wait_for_function("document.body.innerText.includes('Fine')",timeout=14000)
  assert t.locator('#clipBar').get_attribute('data-detector')=='silero'
  assert t.evaluate('Math.max(...scores) >= 0.4 && scores.at(-1) < 0.4')
  assert t.locator('#history .user p').inner_text()=='how are you?'
  t.wait_for_timeout(1000)
  assert t.evaluate('track.readyState')=='ended'
 finally:print(t.inner_text('body'))
