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
 const stop=document.createElement('button');stop.textContent='Stop listening';stop.onclick=()=>stopAudio();banner.append(stop)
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
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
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
 return '<section class="voiceDeck"><div><strong>Voice assistant</strong><small>Speak once or say “Hey DS, my day”. '+(wake?'Listens locally in English for one request or 4 minutes. Keep this tab visible.':'Tamil needs an offline speech pack.')+'</small></div><div class="row">'+button('Speak offline','offlineChat()')+wake+button('My day','readBriefing()')+'</div></section>'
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
  reviewDictation(field,true)
 }
 mic.readyText=ready
 mic.start()
}

function phraseKey(text){
 return text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'')
}
function correctedSpeech(text){
 return phrasePairs.find(pair=>pair[0]===phraseKey(text))?.[1]||text
}
async function indianSpeechPack(){
 const status=$('#packStatus')
 const R=window.SpeechRecognition||window.webkitSpeechRecognition
 const config={langs:['en-IN'],processLocally:true}
 status.textContent='Checking this browser…'
 try{
  if(!R?.available||!('processLocally' in R.prototype))throw Error()
  const state=await R.available(config)
  if(state==='downloading'){status.textContent='Downloading. Check again later.';return}
  if(state==='downloadable'&&R.install){
   if(!confirm('Download the Indian English offline speech pack for Speak offline?')){status.textContent='Download cancelled.';return}
   status.textContent='Installing…'
   if(!await R.install(config))throw Error()
  }else if(state!=='available')throw Error()
  status.textContent='Ready. Select English and use Speak offline. Hey DS uses the built-in model.'
 }catch{status.textContent='Indian English pack unavailable here. Built-in English still works offline.'}
}
function phrasePanel(){
 return '<details><summary>Offline speech settings</summary>'+button('Check Indian English pack','indianSpeechPack()')+' <span id=packStatus role=status></span><p>Edit a fresh voice transcript and choose Remember correction. Exact phrases stay encrypted on this device. Avoid private details and payment commands.</p><div id="phraseList">'+phraseList()+'</div></details>'
}
function phraseList(){
 return phrasePairs.map(([from,to],i)=>'<p>'+esc(from)+' → '+esc(to)+' '+button('Forget','forgetPhrase('+i+')')+'</p>').join('')||'No saved corrections.'
}
function forgetPhrase(i){
 if(locked)return
 phrasePairs.splice(i,1)
 persist()
 $('#phraseList').innerHTML=phraseList()
}
function reviewDictation(field,local=false){
 field.dataset.spoken='yes'
 field.focus()
 field.scrollIntoView?.({block:'center'})
 const hint=$('#voiceReview')
 if(!hint)return
 const heard=field.value.trim()
 field.oninput=null
 hint.textContent='Check the words and amounts before sending.'
 if(!local||!heard)return
 const key=phraseKey(heard)
 const draft=field.value=correctedSpeech(heard)
 const update=()=>{
  const next=field.value.trim()
  hint.textContent='Heard “'+heard+'”. '+(draft!==heard?'Applied your saved correction. ':'')+'Check before sending. '
  if(!key||!next||next===draft||key===phraseKey(next)||Math.max(next.length,heard.length)>120||/[\d₹@]/.test(next+heard))return
  const teach=document.createElement('button')
  teach.textContent='Remember correction on this device'
  teach.onclick=()=>{
   if(locked||!field.isConnected||next!==field.value.trim())return
   phrasePairs=[[key,next],...phrasePairs.filter(pair=>pair[0]!==key)].slice(0,100)
   persist()
   $('#phraseList').innerHTML=phraseList()
   hint.textContent='Saved on this device. Review your message before sending.'
   field.oninput=null
  }
  hint.append(teach)
 }
 field.oninput=update
 update()
}
async function offlineChat(){
 stopAudio()
 const field=$('#chatInput')
 const R=window.SpeechRecognition||window.webkitSpeechRecognition
 if(localStorage.lang!=='ta-IN'&&R?.available&&'processLocally' in R.prototype){
  try{
   if(await R.available({langs:['en-IN'],processLocally:true})==='available'){
    if(field.isConnected&&!locked&&!document.hidden)return dictate(field,false,R,'en-IN')
    return
   }
  }catch{}
 }
 if(field.isConnected&&!locked&&!document.hidden)return dictate(field)
}
function recordingControls(){
 if(!edgeHost)return ''
 return '<div class="speechTools"><strong>Whisper · Groq</strong><select id="speechLang" aria-label="Recording language"><option value="en">English</option><option value="ta">தமிழ்</option><option value="auto">Mixed / Tanglish</option></select>'+button('Record voice','captureClip()')+'<div id="clipBar" role="status">Record up to 30 seconds. Only approved clips go to Groq.</div></div>'
}
async function captureClip(){
 if(locked||chatBusy||document.hidden)return
 stopAudio()
 const bar=$('#clipBar'),field=$('#chatInput'),lang=$('#speechLang').value
 if(!googleOK){bar.textContent='Sign in with Google first.';return}
 const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(m=>window.MediaRecorder?.isTypeSupported(m))
 if(!mime){bar.textContent='Recording unavailable. Try Edge or Chrome.';return}
 let stream,rec,url,timer,done=false
 const chunks=[],controller=new AbortController()
 function release(){clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop())}
 const mic=listener={clip:true,abort(){
  done=true;release();controller.abort()
  if(rec?.state==='recording')rec.stop()
  if(url)URL.revokeObjectURL(url)
  if(listener===mic)listener=null
  bar.textContent='Recording cleared.'
 }}
 const valid=()=>!done&&listener===mic&&!locked&&!document.hidden&&field.isConnected&&bar.isConnected
 function control(label,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;bar.append(b)
 }
 try{
  bar.textContent='Allow microphone access…'
  stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
  if(!valid()){release();return}
  rec=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:64000})
  rec.ondataavailable=e=>{if(!done&&e.data.size)chunks.push(e.data)}
  rec.onerror=()=>{mic.abort();bar.textContent='Recording failed. Check your microphone.'}
  rec.onstop=()=>{
   release()
   if(!valid())return mic.abort()
   const clip=new Blob(chunks,{type:mime.split(';')[0]})
   if(clip.size<500){mic.abort();bar.textContent='No audio. Try speaking closer to your microphone.';return}
   const audio=document.createElement('audio');audio.controls=true;audio.src=url=URL.createObjectURL(clip)
   bar.textContent='Review this clip before sharing it. ';bar.append(audio)
   control('Send audio to Groq for transcription',async()=>{
    if(!valid())return
    audio.pause()
    bar.textContent='Transcribing…'
    try{
     const response=await fetch('/api/speech',{method:'POST',headers:{'X-DS':'1','X-DS-Language':lang,...(sessionStorage.dsToken?{Authorization:'Bearer '+sessionStorage.dsToken}:{})},body:clip,signal:controller.signal,cache:'no-store',redirect:'error'})
     const result=await response.json()
     if(!valid())return
     if(!response.ok||!result.text)throw Error(result.error||'Try recording again.')
     field.value=[field.value.trim(),result.text].filter(Boolean).join(' ')
     mic.abort();bar.textContent='Transcript ready. Audio cleared.';reviewDictation(field)
    }catch(e){if(valid()){mic.abort();bar.textContent=e.message}}
   })
   control('Discard',()=>mic.abort())
  }
  rec.start()
  const finish=()=>{if(rec.state==='recording')rec.stop();release()}
  bar.textContent='● Recording locally… '
  control('Stop and review',finish);control('Cancel',()=>mic.abort())
  timer=setTimeout(finish,30000)
 }catch{mic.abort();bar.textContent='Could not record. Check your microphone permission and input device.'}
}
