const enc=new TextEncoder(), bytes=a=>new Uint8Array(a)
let key,queue=Promise.resolve(),idle,listener,recorder,locked=true,revision=localStorage.ds
function resetIdle(){clearTimeout(idle);if(!locked)idle=setTimeout(lock,300000)}
for(const type of ['pointerdown','keydown'])document.addEventListener(type,resetIdle)
function lock(){locked=true;if(cloudMode){grants.clear();consentWindow?.close()}clearBillFiles();endRentReport();stopAudio();document.body.textContent='Locking…';queue.finally(()=>location.reload())}
function persist(){
let snapshot=enc.encode(JSON.stringify(localSnapshot()))
queue=queue.then(async()=>{
let iv=crypto.getRandomValues(bytes(12))
let cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,snapshot)
if(localStorage.ds!==revision)throw Error()
let record=JSON.stringify({iv:[...iv],cipher:[...bytes(cipher)],salt:[...salt]})
localStorage.ds=record;revision=record
localStorage.removeItem('daybook');planSync();return true
}).catch(()=>{alert('Save failed. Check storage or close other DS tabs. Recent changes may be lost.');return false})
}
let salt=revision?bytes(JSON.parse(revision).salt):crypto.getRandomValues(bytes(16))
let restoreVault=null
async function checkNewDevice(){
 if(revision||(!edgeHost&&!globalThis.location?.hostname?.endsWith('.pages.dev')))return true
 try{
  if(!edgeHost)throw Error()
  const status=await api('status')
  if(status.sync===true){
   const remote=await api('vault')
   restoreVault=remote.payload||null
   return true
  }
 }catch(e){diagnostic('Check owner and vault',e)}
 $('main').innerHTML='<section class=welcome>'+scenery()+'<div><small>DS / PRIVATE</small><h1>Owner access</h1></div></section><section class=entry><h2>Verify this device</h2><p>Sign in with the owner Google account before setting up a vault. First setup requires internet access.</p><p role=status>'+esc(syncDetail)+'</p><a href="https://assistant.deepusiva.com/login">Continue with Google</a></section>'
 return false
}
async function gate(){
 if(!revision&&(edgeHost||globalThis.location?.hostname?.endsWith('.pages.dev'))){
  $('main').textContent='Verifying owner access…'
  if(!await checkNewDevice())return
 }
$('main').innerHTML=lockScreen()
$('#unlock').onsubmit=async e=>{
e.preventDefault();let f=e.target
if(!revision&&!restoreVault&&f[0].value!==f[1].value)return alert('Passphrases differ')
f.querySelector('button').disabled=true
if(!revision){
 const restoring=!!restoreVault
 if(!await checkNewDevice())return
 if(restoring!==!!restoreVault)return gate()
}
try{
let base=await crypto.subtle.importKey('raw',enc.encode(f[0].value),'PBKDF2',false,['deriveKey'])
key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
if(revision){let v=JSON.parse(revision);data=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv)},key,bytes(v.cipher))))}
else data=JSON.parse(localStorage.daybook||'[]')
if(!revision&&restoreVault){
 const remote=await decryptCloud(await sealKey(base,un64(restoreVault.salt)),restoreVault)
 const merged=combine({records:data,clocks:{}},remote)
 openSnapshot({records:merged.records.filter(x=>x.kind!=='ChatMessage'),clocks:merged.clocks},base)
 receiveMessages(merged.records)
 localStorage.syncMode='yes';restoreVault=null
}else{
 openSnapshot(data,base)
 if(!revision&&edgeHost&&$('#startSync')?.value==='yes')localStorage.syncMode='yes'
}
if(edgeHost)await restorePreviews()
locked=false;resetIdle();if(cloudMode){page=activeRoute();syncRoute()}save();if(edgeHost)checkGoogle()
}catch(e){alert(!revision&&restoreVault?diagnostic('Restore cloud vault',e):'Unable to unlock. Check your passphrase.');f.querySelector('button').disabled=false}
}}
function stopAudio(){if(typeof stopSpeaking==="function")stopSpeaking();endTalk();if(typeof Phone!=='undefined'&&Phone.speakText)Phone.speakText('','en');guiding=false;listener?.abort();listener=null;if(recorder?.state==='recording')recorder.stop();window.speechSynthesis?.cancel()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudio();else if(!locked)refresh()})
function refresh(){if(locked)return;if(cloudMode&&typeof dueReports==='function')dueReports();if(data.some(x=>x.expires<=Date.now())||new Date().toDateString()!==new Date(day+'T12:00').toDateString())save()}
setInterval(()=>{refresh();checkAlerts()},20000)
function speak(s){if(cloudMode&&typeof sayDS==="function")return sayDS(spokenSummary(s));if(typeof Phone!=='undefined'&&Phone.speakText)return Phone.speakText(s,localStorage.lang==='ta-IN'?'ta':'en');let v=window.speechSynthesis?.getVoices().find(x=>x.localService&&x.lang.startsWith(/[஀-௿]/.test(s)?'ta':'en'));if(v){let u=new SpeechSynthesisUtterance(s);u.voice=v;speechSynthesis.speak(u)}}
async function voice(){
if(typeof Phone!=='undefined')return nativeVoice()
if(listener){stopAudio();$('#reply').textContent='Listening stopped.';return}
let R=desktopRecognizer()
try{
if(!R||!('processLocally' in R.prototype))throw Error()
let r=new R();r.processLocally=true;r.lang=localStorage.lang||'en-US';r.continuous=true
if(await R.available({langs:[r.lang],processLocally:true})!=='available'||locked||page!=='Today')throw Error()
listener=r
r.onresult=e=>{if(listener!==r)return
let s=e.results[e.resultIndex][0].transcript.trim().replace(/[.?!]+$/,'')
let m=s.match(/^(?:hey|hi|hello|ஹே|ஹாய்|ஹலோ)[ ,]+(?:d[. ]*s\b|டி *எஸ்)[ ,.]*(.*)/i)
if(!m)m=[s,s]
if(routeSpeech(m[1])||clockCommand(m[1])||beginVehicle(m[1]))return
const route=tabs.find(t=>m[1].toLowerCase()==='open '+t.toLowerCase())
if(route){go(route);return}
let msg=m[1]||(localStorage.lang==='ta-IN'?'வணக்கம், என்ன உதவி வேண்டும்?':'I’m here. How can I help?')
if(/^(my day|இன்றைய வேலை|இன்று என்ன வேலை|innaiku enna velai|inniku enna velai)$/i.test(m[1])){ask('my day');msg=reply}
else if(m[1]){go('Chat');$('#chatInput').value=m[1];askBrain(true);return}
$('#reply').textContent=msg;speak(msg)}
r.onend=()=>{if(listener===r){listener=null;if($('#reply'))$('#reply').textContent+=' · Mic off'}}
r.start();$('#reply').textContent='Wait for Listening, then say your command.'
}catch{listener=null;alert('Offline Tamil recognition is unavailable here. Select English on Today to use the built-in recognizer.')}}
async function memo(){
if(recorder?.state==='recording'){recorder.stop();return}
let stream
try{
stream=await navigator.mediaDevices.getUserMedia({audio:true})
if(locked||page!=='Notes')throw Error()
let r=recorder=new MediaRecorder(stream,{audioBitsPerSecond:24000})
r.onstop=()=>stream.getTracks().forEach(t=>t.stop())
r.ondataavailable=e=>{if(locked||!e.data.size)return
let reader=new FileReader();reader.onload=()=>{if(!locked)add({kind:'Note',title:'Voice memo',audio:reader.result,date:day,expires:Date.now()+86400000})};reader.readAsDataURL(e.data)}
r.start();$('#record').textContent='Stop recording · 30s max';setTimeout(()=>{if(r.state==='recording')r.stop()},30000)
}catch{stream?.getTracks().forEach(t=>t.stop());alert('Recording unavailable')}}
function play(id){let a=data.find(x=>x.id===id)?.audio;if(/^data:audio\//.test(a))new Audio(a).play()}
function searchWeb(){let q=$('#query').value.trim();if(q&&confirm('Send only this query to DuckDuckGo? They also see your network address.\n'+q))window.open('https://duckduckgo.com/?q='+encodeURIComponent(q),'_blank','noopener,noreferrer')}
async function backup(){
let iv=crypto.getRandomValues(bytes(12))
let cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(data.filter(x=>!x.expires))))
file('ds.json',JSON.stringify({iv:[...iv],salt:[...salt],cipher:[...bytes(cipher)]}),'application/json')
}
async function readBackup(f,strict=false){
let v=JSON.parse(await f.text())
if(Array.isArray(v)){if(strict)throw Error();return v}
let pass=prompt('Original backup passphrase')
if(!pass)throw Error()
let base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey'])
let k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes(v.salt)},base,{name:'AES-GCM',length:256},false,['decrypt'])
return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv)},k,bytes(v.cipher))))
}
