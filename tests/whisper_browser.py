"""Exercise Whisper with actual synthetic audio, locally served app and offline Chromium."""
from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import threading,subprocess,tempfile
counts={}
class Handler(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  if path.startswith('/voice-v1/'):return super().translate_path(path.replace('/voice-v1/','/speech-assets/'))
  return super().translate_path('/dist'+path)
 def do_GET(self):
  name=self.path.split('?')[0]
  counts[name]=counts.get(name,0)+1
  if name.endswith('/decoder-aa') and counts[name]<=3:
   self.send_error(503)
   return
  if self.path=='/api/status':
   self.send_response(200);self.end_headers();self.wfile.write(b'{"sync":true}');return
  if self.path=='/cloud.js':
   body=Path('dist/cloud.js').read_text().replace("const edgeHost=[","const edgeHost=true||[").encode()
   self.send_response(200);self.send_header('Content-type','text/javascript');self.end_headers();self.wfile.write(body)
  else:super().do_GET()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 audio=tmp+'/test.wav'
 subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i',"flite=text='Hello how are you':voice=slt",'-af','volume=0.06,adelay=1000,apad=pad_dur=15','-ar','16000',audio],check=True)
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+audio])
 t=b.new_page()
 t.set_default_timeout(60000)
 t.on('pageerror',lambda e:print('error',e,flush=True))
 def unlock():
  t.locator('#unlock').wait_for()
  for i in t.locator('#unlock input').all():i.fill('test-only-12345678')
  t.locator('#unlock button').click()
  t.locator('nav').get_by_text('Chat',exact=True).click()
 def wait(expr):
  for _ in range(300):
   if t.evaluate(expr):return
   t.wait_for_timeout(200)
  raise Exception(expr)
 t.goto('http://127.0.0.1:'+str(server.server_port)+'/')
 wait('!!navigator.serviceWorker.controller')
 unlock()
 t.get_by_text('Enable Whisper',exact=False).click()
 wait("document.querySelector('#speechSetup')?.innerText==='Resume setup'")
 print(t.locator('#whisperStatus').inner_text(),flush=True)
 assert '10 verified files kept' in t.locator('#whisperStatus').inner_text()
 assert counts['/voice-v1/model/onnx/decoder-aa']==3
 t.get_by_text('Resume setup',exact=True).click()
 wait("localStorage.dsWhisper==='v1'||document.querySelector('#whisperStatus')?.textContent.includes('failed')")
 print(t.locator('#whisperStatus').inner_text(),flush=True)
 assert t.evaluate("localStorage.dsWhisper==='v1'")
 assert counts['/voice-v1/model/onnx/encoder_model_quantized.onnx']==1
 t.context.set_offline(True)
 t.reload()
 unlock()
 t.get_by_text('Speak offline',exact=True).first.click()
 wait("document.querySelector('#chatInput').value.length>0 || /failed|No clear|unavailable|Could not/.test(document.querySelector('#whisperStatus').textContent)")
 result=t.locator('#chatInput').input_value()
 print(t.locator('#whisperStatus').inner_text(),result,flush=True)
 assert 'how are you' in result.lower()
 t.locator("#chatInput").fill("")
 t.get_by_text("Start conversation",exact=True).click()
 wait("document.querySelector('#talkLog').textContent.includes('Vanakkam')")
 t.get_by_text("End conversation",exact=True).click()
 assert t.evaluate("talk===null && listener===null")
 b.close()
