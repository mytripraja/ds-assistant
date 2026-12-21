const portableDS=typeof location!=='undefined'&&location.origin==='http://127.0.0.1:49627'
const qwenUrl='https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf'
const modelCache='ds-local-brain-1'
async function modelStore(){
 try{return await caches.open(modelCache)}catch{return null}
}
function brainInfo(){
 if(typeof Phone!=='undefined'||portableDS)return 'Everyday actions are ready. The built-in AI loads on your first general question.'
 if(localStorage.aiInstalled==='yes')return 'AI saved in this browser. Send a question to load it.'
 return 'Everyday actions are ready. Set up offline chat once in this browser.'
}
function modelControls(){
 if(engine||chatBusy||portableDS||typeof Phone!=='undefined')return ''
 if(localStorage.aiInstalled==='yes')return '<details><summary>Repair saved model</summary>'+button('Download again','installBrain()')+'</details>'
 return '<p>Get the AI model from Hugging Face once. Your question stays on this device.</p>'+button('Download and start AI · 379 MB','installBrain()')+'<details><summary>Use an existing model file</summary><input type=file accept=".gguf" onchange="loadBrain(this.files[0])"></details>'
}
async function installBrain(){
 if(locked||chatBusy||engine)return
 if(!confirm('Download the 379 MB Qwen3 model from Hugging Face? The provider sees your network address. No messages or audio are sent.'))return
 await loadBrain('download')
}
async function desktopModel(){
 if(portableDS||typeof Phone!=='undefined')return 'bundled'
 const store=await modelStore()
 const hit=await store?.match('./saved-qwen.gguf')
 if(!hit)localStorage.removeItem('aiInstalled')
 return hit?new File([await hit.blob()],'model.gguf'):null
}
async function getWeights(src){
 if(portableDS&&src==='bundled'){
  const chunks=[],size=396705472
  for(let start=0;start<size;start+=8388608){
   if(locked)throw Error('Vault locked')
   const end=Math.min(start+8388608,size)-1
   const r=await fetch('./model.gguf',{headers:{Range:'bytes='+start+'-'+end}})
   if(r.status!==206)throw Error('Model range unavailable ('+r.status+')')
   chunks.push(await r.blob())
   if(page==='Chat')$('#chatStatus').textContent='Reading local AI · '+Math.round((end+1)/size*100)+'%'
  }
  return new File(chunks,'model.gguf')
 }
 const remote=src==='download'
 const res=await fetch(remote?qwenUrl:'./model.gguf',remote?{credentials:'omit',referrerPolicy:'no-referrer'}:{})
 if(!res.ok)throw Error('Model download failed ('+res.status+')')
 if(!remote)return new File([await res.blob()],'model.gguf')
 const reader=res.body.getReader(),parts=[]
 let n=0
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  n+=value.length
  if(n>396705472){await reader.cancel();throw Error('Unexpected model size')}
  parts.push(value)
  if(page==='Chat'&&!locked)$('#chatStatus').textContent='Downloading AI · '+Math.floor(n/396705472*100)+'%'
 }
 return new File(parts,'model.gguf')
}
async function verifyModel(file){
 const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
 const digest=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!=='ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a')throw Error('File verification failed. Download the supplied Qwen3 model again.')
}
let recognizerModel=null
function desktopRecognizer(){
 if(typeof Phone==='undefined'&&localStorage.lang!=='ta-IN')return EnglishSpeech
 return window.SpeechRecognition||window.webkitSpeechRecognition
}
function showMic(message){
 let banner=$('#micStatus')
 if(!banner&&message){
  banner=document.createElement('div');banner.id='micStatus';banner.setAttribute('role','status')
  banner.style.cssText='position:sticky;top:4px;z-index:10;background:#183f36;color:white;padding:12px;border-radius:14px'
  $('main').prepend(banner)
 }
 if(!banner)return
 if(!message){banner.remove();return}
 banner.textContent=message+' '
 const stop=document.createElement('button');stop.textContent='Cancel';stop.onclick=()=>stopAudio();banner.append(stop)
}
function englishModel(){
 if(!recognizerModel)recognizerModel=new Promise((resolve,reject)=>{
  const m=new Vosk.Model('english.tar.gz',-1)
  const timer=setTimeout(()=>fail(),120000)
  function fail(){clearTimeout(timer);m.worker.terminate();reject(new Error('Speech files could not load. Check your connection and try again.'))}
  m.worker.addEventListener('error',fail,{once:true})
  m.on('error',fail)
  m.on('load',e=>{clearTimeout(timer);if(e.result)resolve(m);else fail()})
 }).catch(e=>{recognizerModel=null;throw e})
 return recognizerModel
}
class EnglishSpeech{
 get processLocally(){return true}
 set processLocally(v){}
 static available(){return Promise.resolve('available')}
 async start(){
  try{
   showMic('Preparing local English speech…')
   this.ctx=new AudioContext({sampleRate:16000})
   await this.ctx.resume()
   const model=await englishModel()
   if(this.closed)return
   showMic('Allow microphone access in this browser.')
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
   if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream
   const ctx=this.ctx,rec=this.rec=new model.KaldiRecognizer(ctx.sampleRate)
   rec.on('result',e=>{
    const text=e.result?.text?.trim()
    if(!text||this.closed)return
    if(this.wakeText)return this.wakeText(text)
    this.finish()
    try{this.onresult?.({results:[[{transcript:text}]],resultIndex:0})}finally{this.onend?.()}
   })
   const node=this.node=ctx.createScriptProcessor(4096,1,1)
   node.onaudioprocess=e=>{if(!this.closed)rec.acceptWaveform(e.inputBuffer)}
   this.source=ctx.createMediaStreamSource(stream)
   this.source.connect(node);node.connect(ctx.destination)
   showMic(this.readyText||'Listening · speak now, then pause.')
   if(this.wakeText){this.limit=setTimeout(()=>this.abort(),240000);return}
   this.limit=setTimeout(()=>{rec.retrieveFinalResult();this.endTimer=setTimeout(()=>this.fail('No clear speech heard. Check your Windows input device and try again.'),1300)},15000)
  }catch(e){
   this.fail(e.name==='NotAllowedError'?'Microphone blocked. Allow the microphone in your browser and Windows Settings → Privacy & security → Microphone.':e.message||'Could not open microphone.')
  }
 }
 fail(message){if(this.closed)return;this.abort();alert(message)}
 finish(){
  if(this.closed)return
  this.closed=true;clearTimeout(this.limit);clearTimeout(this.endTimer)
  this.stream?.getTracks().forEach(t=>t.stop());this.node?.disconnect();this.source?.disconnect();this.ctx?.close()
  this.rec?.remove();showMic('')
 }
 abort(){this.finish();this.onend?.()}
 stop(){this.finish()}
}

// Foreground only. The recognizer discards speech before the wake phrase.
function wakeCommand(raw,waiting=false){
 const text=raw.trim()
 const stripped=stripGreeting(text)
 if(stripped!==text)return stripped
 return waiting?text:null
}
function voiceDeck(){
 const wake=typeof Phone==='undefined'&&localStorage.lang!=='ta-IN'?button('Enable Hey DS','listenForDS()'):''
 return '<section class="voiceDeck"><div><strong>Voice assistant</strong><small>Speak once or say “Hey DS, my day”. '+(wake?'Listens locally in English for one request or 4 minutes. Keep this tab visible.':'Tamil needs an offline speech pack.')+'</small></div><div class="row">'+button('Speak now',"dictate(\'chatInput\')")+wake+button('My day','readBriefing()')+'</div></section>'
}
function readBriefing(){
 stopAudio()
 const content=briefing()
 turns.push({role:'assistant',content});updateChat();speak(content)
}
function listenForDS(){
 if(locked||document.hidden||page!=='Chat'||chatBusy)return
 if($('#chatInput').value.trim())return alert('Send or clear the current draft first.')
 stopAudio()
 const mic=listener=new EnglishSpeech()
 const ready='Listening locally · Say “Hey DS” followed by your request.'
 let until=0,timer
 mic.onend=()=>{clearTimeout(timer);if(listener===mic)listener=null}
 mic.wakeText=text=>{
  if(listener!==mic||locked||document.hidden||page!=='Chat')return mic.abort()
  if(window.speechSynthesis?.speaking||chatBusy)return
  const command=wakeCommand(text,Date.now()<until)
  if(command===null)return
  clearTimeout(timer)
  if(!command){
   until=Date.now()+8000
   showMic('I’m listening · Say your request now.')
   timer=setTimeout(()=>{if(listener===mic)showMic(ready)},8000)
   return
  }
  until=0
  if(/^(cancel|stop|stop listening)$/i.test(command))return mic.abort()
  const field=$('#chatInput')
  if(!field||field.value.trim())return mic.abort()
  mic.abort()
  field.value=command
  resetIdle()
  askBrain(true)
 }
 mic.readyText=ready
 mic.start()
}
