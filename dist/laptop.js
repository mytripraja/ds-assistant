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
 if(!await DSRuntime.review('Download the 379 MB Qwen3 model from Hugging Face? The provider sees your network address. No messages or audio are sent.'))return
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
 if(!message){banner.remove();document.querySelector?.('.soundWave')?.style.removeProperty('--level');return}
 banner.textContent=message+' '
 const stop=document.createElement('button');stop.textContent=message.includes('Whisper offline')||message.includes('Transcribing')?'Cancel':'Stop listening';stop.onclick=()=>stopAudio();banner.append(stop)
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
   const stream=await navigator.mediaDevices.getUserMedia({audio:{...preferredMic(),channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
   if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream
   const ctx=this.ctx,rec=this.rec=new model.KaldiRecognizer(ctx.sampleRate)
   if(this.wakeText){
    // A small vocabulary gives short, isolated wake phrases a second pass.
    // Keep the free-form recognizer for requests spoken in the same breath.
    const phrases=['hey','hi','hello'].flatMap(h=>['d s','dee ess','dee es'].map(name=>h+' '+name))
    this.keyword=new model.KaldiRecognizer(ctx.sampleRate,JSON.stringify([...phrases,'[unk]']))
    this.keyword.on('result',e=>{
     const phrase=e.result?.text?.trim()
     if(!this.closed&&phrase&&wakeCommand(phrase)==='')this.wakeText(phrase,true)
    })
    rec.on('partialresult',e=>{
     const partial=e.result?.partial?.trim()
     if(!this.closed&&partial&&wakeCommand(partial)!==null)this.signal?.('I hear DS · Finish your request or pause for the tone.')
    })
   }
   rec.on('result',e=>{
    const text=e.result?.text?.trim()
    if(!text||this.closed)return
    if(this.wakeText)return this.wakeText(text)
    this.finish()
    try{this.onresult?.({results:[[{transcript:text}]],resultIndex:0})}finally{this.onend?.()}
   })
   const node=this.node=ctx.createScriptProcessor(4096,1,1)
   node.onaudioprocess=e=>{
    if(this.closed)return
    if(this.keyword){
     const samples=e.inputBuffer.getChannelData(0)
     let power=0
     for(const sample of samples)power+=sample*sample
     this.level(Math.sqrt(power/samples.length))
     this.keyword.acceptWaveform(e.inputBuffer)
    }
    rec.acceptWaveform(e.inputBuffer)
   }
   this.source=ctx.createMediaStreamSource(stream)
   this.source.connect(node);node.connect(ctx.destination)
   showMic(this.readyText||'Listening · speak now, then pause.')
   if(this.wakeText){this.setupBanner();this.limit=setTimeout(()=>this.abort(),240000);return}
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
  this.keyword?.remove();this.rec?.remove();showMic('')
 }
 abort(){this.finish();this.onend?.()}
 stop(){this.finish()}
}

// Foreground only. The recognizer discards speech before the wake phrase.
function wakeCommand(raw,waiting=false){
 const text=raw.trim()
 const variant=text.match(/^(?:hey|hay|hi|high|hello)[ ,]+(?:d[. ]*s|dee[ .]*(?:s|ess|es)|d (?:ess|es|yes)|the (?:s|ess|es)|dees)\b[, .!?]*/i)
 if(variant)return text.slice(variant[0].length).trim()
 const stripped=stripGreeting(text)
 if(stripped!==text)return stripped
 return waiting?text:null
}
function voiceDeck(){
 const wake=typeof Phone==='undefined'&&localStorage.lang!=='ta-IN'?button('Enable Hey DS','listenForDS()')+button('Tune Hey DS','tuneWake()'):''
 return '<section class="voiceDeck"><div><strong>Voice shortcuts</strong><small>Speak once or say “Hey DS, my day”. '+(wake?'Listens locally in English for one request or 4 minutes. Keep this tab visible.':'Tamil needs an offline speech pack.')+'</small></div><div class="row">'+button('Speak offline','offlineChat()')+wake+button('My day','readBriefing()')+'</div></section>'
}
function readBriefing(){
 stopAudio()
 const content=briefing()
 turns.push({role:'assistant',content});updateChat();speak(content)
}
let sessionWake=''
function tuneWake(){
 if(locked||document.hidden||page!=='Chat')return
 stopAudio()
 const mic=listener=new EnglishSpeech()
 mic.readyText='Say Hey DS alone now. Review the words before using them.'
 mic.onend=()=>{if(listener===mic)listener=null}
 mic.onresult=async e=>{
  if(locked||listener!==mic||page!=='Chat'||document.hidden)return
  const heard=e.results[0][0].transcript.toLowerCase().trim()
  if(!/^[a-z]{1,12}( [a-z]{1,12}){1,3}$/.test(heard))return alert('Try again with a short two to four word phrase.')
  if(await DSRuntime.review('Use “'+heard+'” as an extra wake phrase until you reload or lock DS? Common phrases can wake DS accidentally.')){
   sessionWake=heard
   listenForDS()
  }
 }
 mic.start()
}
function listenForDS(){
 if(locked||document.hidden||page!=='Chat'||chatBusy)return
 if($('#chatInput').value.trim())return alert('Send or clear the current draft first.')
 stopAudio()
 const mic=listener=new EnglishSpeech()
 const ready='Say “Hey DS” and pause for the tone, or tap Wake now.'
 let until=0,timer,quiet,status,meter,ignoreUntil=0
 const active=()=>listener===mic&&!locked&&!document.hidden&&page==='Chat'&&!chatBusy
 mic.signal=message=>{if(status&&active())status.textContent=message}
 const noSound=()=>{if(!until)mic.signal('Very little sound. Check your microphone input and mute switch.')}
 mic.setupBanner=()=>{
  const banner=$('#micStatus')
  status=document.createElement('span')
  status.textContent=ready
  meter=document.createElement('meter')
  meter.max=1
  meter.setAttribute('aria-label','Microphone level')
  const tap=document.createElement('button')
  tap.textContent='Wake now'
  tap.onclick=()=>wake(false)
  banner.replaceChildren(status,meter,tap,banner.lastElementChild)
  quiet=setTimeout(noSound,5000)
 }
 mic.level=rms=>{
  meter.value=Math.min(1,rms*18)
  if(rms>0.004){
   clearTimeout(quiet)
   if(status.textContent.startsWith('Very little'))mic.signal(ready)
  }
 }
 mic.onend=()=>{clearTimeout(timer);clearTimeout(quiet);if(listener===mic)listener=null}
 function wake(fromKeyword){
  if(!active())return
  until=Date.now()+12000
  ignoreUntil=Date.now()+(fromKeyword?650:0)
  clearTimeout(timer)
  mic.signal('Yes, I’m listening! Say your request now.')
  timer=setTimeout(()=>{until=0;mic.signal(ready)},12000)
  const ctx=mic.ctx
  if(ctx?.createOscillator){
   const tone=ctx.createOscillator(),gain=ctx.createGain()
   tone.frequency.value=740
   gain.gain.value=0.07
   gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.16)
   tone.connect(gain).connect(ctx.destination)
   tone.start();tone.stop(ctx.currentTime+0.17)
  }
  if(typeof whisperEnabled==='function'&&whisperEnabled()&&!installingSpeech){clearTimeout(timer);clearTimeout(quiet);whisperDictate(mic)}
 }
 mic.wakeText=(text,keyword=false)=>{
  if(!active())return mic.abort()
  if(window.speechSynthesis?.speaking)return
  const now=Date.now()
  if(keyword&&now<until)return
  const command=sessionWake&&text.toLowerCase()===sessionWake?'':wakeCommand(text,now<until&&now>=ignoreUntil)
  if(command===null){
   if(now>=until)mic.signal('Sound detected. I missed “Hey DS”. Try again or tap Wake now.')
   return
  }
  if(!command){
   if(now>=until)wake(true)
   return
  }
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
   if(!await DSRuntime.review('Download the Indian English offline speech pack for Speak offline?')){status.textContent='Download cancelled.';return}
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
 if(installingSpeech)return
 if(whisperEnabled())return whisperDictate()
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
 return '<div class="speechTools"><strong>Cloud dictation · Groq Whisper Large v3</strong><select id="speechLang" onchange="localStorage.dsClipLang=this.value" aria-label="Recording language"><option value="en">English</option><option value="ta" '+(localStorage.dsClipLang==='ta'?'selected':'')+'>தமிழ்</option><option value="auto" '+(localStorage.dsClipLang==='auto'?'selected':'')+'>Mixed / Tanglish</option></select>'+button('Record voice','captureClip()')+'<div id="clipBar" role="status">Record up to 30 seconds. Only approved clips go to Groq.</div></div>'
}
async function captureClip(testOnly=false){
 if(locked||chatBusy||document.hidden)return
 stopAudio()
 const bar=$('#clipBar'),field=$('#chatInput'),lang='en'
 if(!testOnly&&!googleOK){bar.textContent='Sign in with Google first.';return}
 bar.scrollIntoView?.({block:'center'})
 const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(m=>window.MediaRecorder?.isTypeSupported(m))
 if(!mime){bar.textContent='Recording unavailable. Try Edge or Chrome.';return}
 let stream,rec,url,timer,monitor,analysis,done=false
 const chunks=[],controller=new AbortController()
 function release(){clearTimeout(timer);clearInterval(monitor);analysis?.close();analysis=null;stream?.getTracks().forEach(t=>t.stop())}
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
  stream=await navigator.mediaDevices.getUserMedia({audio:{...preferredMic(),channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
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
   if(testOnly){
    bar.textContent='Local playback only. If speech is faint or distorted, choose another microphone.'
    bar.append(audio);control('Clear test',()=>mic.abort());return
   }
   control('Send audio to Groq for transcription',async()=>{
    if(!valid())return
    audio.pause()
    bar.textContent='Transcribing…'
    try{
     const response=await fetch('/api/speech',{method:'POST',headers:{'X-DS':'1','X-DS-Language':lang,...(typeof speechHeaders==='function'?speechHeaders():{}),...(sessionStorage.dsToken?{Authorization:'Bearer '+sessionStorage.dsToken}:{})},body:clip,signal:controller.signal,cache:'no-store',redirect:'error'})
     const result=await response.json()
     if(!valid())return
     if([429,502,503,504].includes(response.status)&&typeof nativeRepeat==='function'){mic.abort();return nativeRepeat(true)}
     if(!response.ok||!result.text)throw Error(result.error||'Try recording again.')
     field.value=[field.value.trim(),cleanVoiceGreeting(result.text)].filter(Boolean).join(' ')
     mic.abort();if(typeof voiceMode!=='undefined')voiceMode.source='Groq';bar.textContent='Groq · Transcript ready. Audio cleared.';reviewDictation(field)
    }catch(e){if(valid()){mic.abort();if(e instanceof TypeError&&typeof nativeRepeat==='function')return nativeRepeat(true);bar.textContent=e.message}}
   })
   control('Discard',()=>mic.abort())
  }
  rec.start()
  const finish=()=>{if(rec.state==='recording')rec.stop();release()}
  bar.textContent=testOnly?'Speak for five seconds. Nothing is uploaded. ':'● Listening… '
  control('Stop and review',finish);control('Cancel',()=>mic.abort())
  timer=setTimeout(finish,testOnly?5000:30000)
  if(!testOnly&&window.AudioContext){
   analysis=new AudioContext()
   const analyser=analysis.createAnalyser(),samples=new Float32Array(analyser.fftSize)
   analysis.createMediaStreamSource(stream).connect(analyser)
   let last=0,heard=0,peak=0
   const levels=[]
   monitor=setInterval(()=>{
    analyser.getFloatTimeDomainData(samples)
    const level=Math.sqrt(samples.reduce((n,x)=>n+x*x,0)/samples.length)
    levels.push(level)
    if(levels.length>16)levels.shift()
    peak=Math.max(level,peak*.97)
    const floor=levels.length>=10?[...levels].sort((a,b)=>a-b)[2]:.004
    if(level>Math.max(.006,floor*1.75,peak*.12)){heard++;last=performance.now()}
    if(heard>=3&&performance.now()-last>=1300)finish()
   },50)
  }
 }catch{mic.abort();bar.textContent='Could not record. Check your microphone permission and input device.'}
}

// Opt-in Whisper Base. Only public model files go into Cache Storage.
const whisperFiles=['recognize.js','transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm','model/config.json','model/generation_config.json','model/tokenizer.json','model/tokenizer_config.json','model/preprocessor_config.json','model/onnx/encoder_model_quantized.onnx','model/onnx/decoder-aa','model/onnx/decoder-ab','model/onnx/decoder-ac']
let dictationWorker=null,installingSpeech=false
function whisperEnabled(){return typeof Phone==='undefined'&&edgeHost&&localStorage.dsWhisper==='v1'}
function whisperPanel(){
 if(!edgeHost||typeof Phone!=='undefined')return ''
 const enabled=whisperEnabled()
 return '<section class="card"><strong>Whisper Base · Offline dictation</strong><p>English and Tamil on this device. For mixed speech try Auto. Tap Speak offline or say “Hey DS”, pause for the tone, then speak. The draft stays editable.</p><div class=row>'+
 (enabled?'<select aria-label="Offline dictation language" onchange="localStorage.dsVoiceLang=this.value">'+[['en','English'],['ta','தமிழ்'],['auto','Auto · mixed']].map(([v,t])=>'<option value="'+v+'" '+((localStorage.dsVoiceLang||'en')===v?'selected':'')+'>'+t+'</option>').join('')+'</select>'+button('Speak offline','offlineChat()')+button('Use basic speech','setWhisper(false)'):'<button type=button id=speechSetup onclick="setWhisper(true)">'+(installingSpeech?'Pause download':setupMessage?'Resume setup':'Enable Whisper · ~100 MB')+'</button>')+
 button('Choose microphone','chooseMic()')+button('Test microphone','captureClip(true)')+'<span id=micChoice></span></div><progress id=speechProgress aria-label="Whisper setup" max=100 value="'+setupPercent+'" style="width:100%;height:18px;accent-color:#5144cc" '+(enabled||!setupMessage?'hidden':'')+'></progress><p role=status id=whisperStatus>'+(enabled?'Whisper selected. Wait for “Speak now” before starting.':setupMessage||'Optional download from this site. Audio stays on your device.')+'</p></section>'
}
function voiceStatus(message){
 const bar=$('#whisperStatus')
 if(bar)bar.textContent=message
}
function dropRecognizer(){
 dictationWorker?.terminate()
 dictationWorker=null
}
function runWhisper(audio,lang=localStorage.dsVoiceLang||'en'){
 return new Promise((resolve,reject)=>{
  const w=dictationWorker??=new Worker('/voice-v1/recognize.js',{type:'module'})
  const fail=()=>{clearTimeout(timer);if(w===dictationWorker)dropRecognizer();reject(Error('Speech model unavailable'))}
  const timer=setTimeout(fail,90000)
  w.onerror=fail
  w.onmessage=e=>{
   clearTimeout(timer)
   if(e.data.error)return fail()
   w.onmessage=w.onerror=null
   resolve(e.data)
  }
  w.postMessage({audio,lang},audio?[audio.buffer]:[])
 })
}
const whisperMeta=[[1355, "de8b6e1f4a643b925cdef0ac72b5e1d6b44ae294a6317b928421cc9283e70895"], [876754, "13746ae88695b62e431fc5ebe3beb10a080d2081406047670639ce8c10a9ba25"], [44484, "08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9"], [21596019, "c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39"], [2243, "f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b"], [3832, "61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0"], [2480466, "27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566"], [282682, "2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573"], [339, "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d"], [23201314, "5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46"], [18874368, "eeaa34002b42ad63897998e428bbed4e3ae3b7a19f8843c29e393faba02c4493"], [18874368, "891369bef8b0ae333a803e499da318d8ce0f443e093343221e07339ac2f1f056"], [15944579, "fe6fe524506f8e1fffabf358fb715ed653e47fa3d1b2959ac6088f50471ffce3"]]
let setupController,setupMessage='',setupPercent=0
const whisperSize=whisperMeta.reduce((sum,[size])=>sum+size,0)
function setupState(message,percent=setupPercent){
 setupMessage=message
 setupPercent=percent
 const bar=$('#speechProgress'),action=$('#speechSetup')
 if(bar){bar.hidden=false;bar.value=percent}
 if(action)action.textContent=installingSpeech?'Pause download':'Resume setup'
 voiceStatus(message)
}
function setupProgress(index,complete,loaded,attempt){
 const mb=n=>(n/1000000).toFixed(1)
 const percent=Math.floor((complete+loaded)*100/whisperSize)
 setupState((attempt>1?'Retry '+(attempt-1)+' · ':'')+percent+'% · '+mb(complete+loaded)+' / '+mb(whisperSize)+' MB · File '+(index+1)+' of '+whisperFiles.length,percent)
}
async function validSpeechFile(bytes,index){
 const [size,hash]=whisperMeta[index]
 if(bytes.byteLength!==size)return false
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 return Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')===hash
}
async function downloadSpeechFile(cache,index,complete,signal){
 const path='/voice-v1/'+whisperFiles[index]
 const saved=await cache.match(path)
 if(saved){
  if(await validSpeechFile(await saved.arrayBuffer(),index))return
  await cache.delete(path)
 }
 for(let attempt=1;attempt<=3;attempt++){
  signal.throwIfAborted()
  const controller=new AbortController()
  const pause=()=>controller.abort()
  signal.addEventListener('abort',pause,{once:true})
  let timer
  function watch(){clearTimeout(timer);timer=setTimeout(pause,30000)}
  try{
   watch()
   setupProgress(index,complete,0,attempt)
   const response=await fetch(path+(attempt===1?'':'?retry='+Date.now()),{credentials:'omit',redirect:'error',signal:controller.signal,cache:'no-store'})
   if(!response.ok||!response.body||response.headers.get('content-type')?.includes('text/html'))throw Error('Server response '+response.status)
   const reader=response.body.getReader(),bytes=new Uint8Array(whisperMeta[index][0])
   let loaded=0,last=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    watch()
    if(loaded+value.length>bytes.length)throw Error('Unexpected file size')
    bytes.set(value,loaded);loaded+=value.length
    if(Date.now()-last>100){setupProgress(index,complete,loaded,attempt);last=Date.now()}
   }
   clearTimeout(timer)
   if(!await validSpeechFile(bytes,index))throw Error('Incomplete or changed file')
   signal.throwIfAborted()
   const type=path.endsWith('.js')||path.endsWith('.mjs')?'application/javascript':path.endsWith('.wasm')?'application/wasm':path.endsWith('.json')?'application/json':'application/octet-stream'
   await cache.put(path,new Response(bytes,{headers:{'Content-Type':type,'Content-Length':String(loaded)}}))
   return
  }catch(error){
   controller.abort()
   if(signal.aborted||error.name==='QuotaExceededError'||attempt===3)throw error
   setupState('File '+(index+1)+' interrupted. Retrying automatically…')
   await new Promise(resolve=>setTimeout(resolve,attempt*1000))
  }finally{clearTimeout(timer);signal.removeEventListener('abort',pause)}
 }
}
async function setWhisper(enable){
 if(locked)return
 if(installingSpeech){setupController?.abort();return}
 stopAudio();dropRecognizer()
 localStorage.removeItem('dsWhisper')
 function redraw(){
  const field=$('#chatInput')
  if(!locked&&page==='Chat'&&field){
   const text=field.value
   render();$('#chatInput').value=text
  }
 }
 if(!enable){setupMessage='';redraw();return}
 if(!navigator.serviceWorker?.controller||!window.caches)return voiceStatus('Reload DS once to finish setting up offline storage, then try again.')
 installingSpeech=true
 setupController=new AbortController()
 const signal=setupController.signal
 let complete=0,index=0
 setupState('Checking saved files…',0)
 try{
  const cache=await caches.open('whisper-base-v1')
  for(;index<whisperFiles.length;index++){
   signal.throwIfAborted()
   await downloadSpeechFile(cache,index,complete,signal)
   complete+=whisperMeta[index][0]
   setupProgress(index,complete,0,1)
  }
  signal.throwIfAborted()
  setupState('100% downloaded · Starting Whisper. This can take up to 90 seconds.',100)
  const btn=$('#speechSetup')
  if(btn){btn.disabled=true;btn.textContent='Starting Whisper…'}
  if(!(await runWhisper()).ready)throw Error()
  localStorage.dsWhisper='v1'
  setupMessage=''
  redraw()
 }catch(error){
  dropRecognizer()
  installingSpeech=false
  const btn=$('#speechSetup')
  if(btn)btn.disabled=false
  const reason=signal.aborted?'Paused.':error.name==='QuotaExceededError'?'Storage full. Free some disk space.':index===whisperFiles.length?'Model could not start. Close other tabs and retry.':'File '+(index+1)+' could not download. Check your connection.'
  setupState(reason+' '+index+' verified files kept. Select Resume setup.',Math.floor(100*complete/whisperSize))
 }finally{installingSpeech=false;setupController=null}
}
async function whisperDictate(wakeMic,conversation=null){
 const field=$('#chatInput')
 if(locked||document.hidden||!field||installingSpeech)return
 const mic=wakeMic||{abort(){this.stream?.getTracks().forEach(t=>t.stop());this.node?.disconnect();this.source?.disconnect();this.ctx?.close();showMic('')}}
 mic.conversation=conversation
 const close=mic.abort.bind(mic)
 let timer,finished=false,processing=false
 mic.clip=true
 listener=mic
 const active=()=>listener===mic&&!locked&&!document.hidden&&field.isConnected
 const release=()=>{clearTimeout(timer);close();if(listener===mic)listener=null}
 mic.abort=()=>{
  finished=true
  if(processing)dropRecognizer()
  release()
 }
 const samples=new Float32Array(16000*25)
 let used=0,peak=0,voiced=0,lastVoice=0
 async function finish(){
  if(finished||!active())return
  finished=true
  release()
  if(voiced<1600||!peak){if(conversation)return pauseTalk(conversation,'No clear sound. Check your microphone and resume.');voiceStatus('No clear speech. Check the microphone input and try again.');return}
  const gain=Math.min(24,0.9/peak)
  const input=samples.slice(0,Math.min(used,lastVoice+8000))
  for(let i=0;i<input.length;i++)input[i]*=gain
  processing=true
  listener=mic
  showMic('Transcribing on this device…')
  try{
   const retry=localStorage.dsVoiceLang==='auto'?null:input.slice()
   let result=await runWhisper(input)
   if(active()&&retry&&(!result.text?.trim()||/^\[.*\]$|^\(.*\)$/.test(result.text.trim()))){
    showMic('Retrying locally with automatic language detection…')
    result=await runWhisper(retry,'auto')
   }
   if(!active())return
   const text=result.text?.trim()
   if(conversation){
    listener=null;showMic('')
    if(!text||/^\[.*\]$|^\(.*\)$/.test(text))return pauseTalk(conversation,'No clear speech. Resume when ready.')
    return handleTurn(conversation,correctedSpeech(text))
   }
   if(!text||/^\[.*\]$|^\(.*\)$|^(?:cancel|stop listening)[.!]?$/i.test(text)){voiceStatus('No draft added. Try again.');return}
   const prior=field.value.trim()
   field.value=[prior,text].filter(Boolean).join(' ')
   resetIdle();reviewDictation(field,!prior)
   voiceStatus('Transcript ready. Check names and amounts before sending.')
  }catch{if(conversation)pauseTalk(conversation,'Transcription failed. Resume or type below.');else if(active())voiceStatus('Could not transcribe locally. Switch to basic speech or reinstall Whisper.')}
  finally{processing=false;if(listener===mic){listener=null;showMic('')}}
 }
 try{
  if(!wakeMic){
   showMic('Opening microphone…')
   mic.ctx=new AudioContext({sampleRate:16000})
   await mic.ctx.resume()
   if(!active())return mic.abort()
   const stream=await navigator.mediaDevices.getUserMedia({audio:{...preferredMic(),channelCount:1,noiseSuppression:true,echoCancellation:true,autoGainControl:true}})
   if(!active()){stream.getTracks().forEach(t=>t.stop());return}
   mic.stream=stream
   mic.node=mic.ctx.createScriptProcessor(2048,1,1)
   mic.source=mic.ctx.createMediaStreamSource(stream)
   mic.source.connect(mic.node);mic.node.connect(mic.ctx.destination)
  }else{
   clearTimeout(mic.limit)
   mic.wakeText=()=>{}
   mic.signal=()=>{}
  }
  if(mic.ctx.sampleRate!==16000)throw Error()
  showMic('Speak now · Whisper offline ')
  const banner=$('#micStatus'),meter=document.createElement('meter'),done=document.createElement('button'),state=document.createElement('span')
  meter.setAttribute('aria-label','Voice level')
  done.textContent='Finish';done.onclick=finish
  banner.append(meter,state,done)
  const wave=$('.soundWave')
  let floor=.002
  const startAt=mic.ctx.currentTime+(wakeMic?0.18:0)
  mic.node.onaudioprocess=e=>{
   if(!active()||finished||mic.ctx.currentTime<startAt)return
   const frame=e.inputBuffer.getChannelData(0).subarray(0,samples.length-used)
   samples.set(frame,used);used+=frame.length
   let power=0
   for(const x of frame){power+=x*x;peak=Math.max(peak,Math.abs(x))}
   const level=Math.sqrt(power/frame.length)
   // Estimate ambient level slowly during speech and recover quickly in quiet gaps.
   floor+=(level-floor)*(level<floor ? .24 : level>floor*2 ? .004 : .055)
   const threshold=Math.max(.0018,Math.min(.028,floor*1.85))
   meter.value=Math.min(1,Math.sqrt(Math.max(0,level-floor)*12))
   wave?.style.setProperty('--level',String(.24+meter.value*1.06))
   if(level>threshold){
    voiced+=frame.length;lastVoice=used
   }
   state.textContent=Math.floor(used/16000)+' / 25 s · '+(used-lastVoice<6400&&voiced?'Hearing you':voiced?'Paused · keep speaking':'Waiting for sound')
   if((conversation&&!voiced&&used>160000)||used>=samples.length||(voiced>=3200&&used-lastVoice>=38400))finish()
  }
  timer=setTimeout(finish,26000)
 }catch{mic.abort();if(conversation)pauseTalk(conversation,'Check microphone access.');voiceStatus('Microphone unavailable. Check site permission and your selected input.') }
}

function preferredMic(){
 return sessionStorage.dsMic?{deviceId:{ideal:sessionStorage.dsMic}}:{}
}
async function chooseMic(){
 stopAudio()
 const box=$('#micChoice')
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true})
  stream.getTracks().forEach(t=>t.stop())
  const inputs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput')
  if(!box.isConnected||locked)return
  const menu=document.createElement('select')
  menu.setAttribute('aria-label','Preferred microphone for this tab')
  menu.add(new Option('System default',''))
  for(const [i,d] of inputs.entries())if(d.deviceId)menu.add(new Option(d.label||'Input '+(i+1),d.deviceId))
  menu.value=sessionStorage.dsMic||''
  menu.onchange=()=>{sessionStorage.dsMic=menu.value;voiceStatus('Microphone preference set for this tab.')}
  box.replaceChildren(menu)
 }catch{voiceStatus('Allow microphone access in browser settings, then retry.')}
}

// Only repair a misheard greeting in a DS microphone check. Preserve names in other requests.
function cleanVoiceGreeting(text){
 return text.trim().replace(/^(hey[,\s]+d[. ]*s[.,! ]+)a\s+(?:wario|vario)[.,!? ]+(?=can you hear me[?.! ]*$)/i,'$1how are you? ')
}
