const enc=new TextEncoder(), bytes=a=>new Uint8Array(a)
let key,queue=Promise.resolve(),idle,listener,recorder,locked=true,revision=localStorage.ds
function resetIdle(){clearTimeout(idle);if(!locked)idle=setTimeout(lock,300000)}
for(const type of ['pointerdown','keydown'])document.addEventListener(type,resetIdle)
function lock(){locked=true;stopAudio();document.body.textContent='Locking…';queue.finally(()=>location.reload())}
function persist(){
let snapshot=enc.encode(JSON.stringify(data))
queue=queue.then(async()=>{
let iv=crypto.getRandomValues(bytes(12))
let cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,snapshot)
if(localStorage.ds!==revision)throw Error()
let record=JSON.stringify({iv:[...iv],cipher:[...bytes(cipher)],salt:[...salt]})
localStorage.ds=record;revision=record
localStorage.removeItem('daybook')
}).catch(()=>alert('Save failed. Check storage or close other DS tabs. Recent changes may be lost.'))
}
let salt=revision?bytes(JSON.parse(revision).salt):crypto.getRandomValues(bytes(16))
function gate(){
$('main').innerHTML='<h1>Your private desk</h1><form id=unlock class=card><input type=password required minlength=12 placeholder="Passphrase · 12+ characters">'+(revision?'':'<input type=password required placeholder="Repeat passphrase">')+'<button class=on>'+(revision?'Unlock DS':'Create encrypted vault')+'</button></form><p>Use a unique passphrase. There is no recovery. Records stay in this browser. DS locks after five minutes of inactivity.</p>'
$('#unlock').onsubmit=async e=>{
e.preventDefault();let f=e.target
if(!revision&&f[0].value!==f[1].value)return alert('Passphrases differ')
f.querySelector('button').disabled=true
try{
let base=await crypto.subtle.importKey('raw',enc.encode(f[0].value),'PBKDF2',false,['deriveKey'])
key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
if(revision){let v=JSON.parse(revision);data=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv)},key,bytes(v.cipher))))}
else data=JSON.parse(localStorage.daybook||'[]')
locked=false;resetIdle();save()
}catch{alert('Unable to unlock. Check your passphrase.');f.querySelector('button').disabled=false}
}}
function stopAudio(){if(typeof Phone!=='undefined'&&Phone.speakText)Phone.speakText('','en');guiding=false;listener?.abort();listener=null;if(recorder?.state==='recording')recorder.stop();window.speechSynthesis?.cancel()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudio();else if(!locked)refresh()})
function refresh(){if(locked)return;if(data.some(x=>x.expires<=Date.now())||new Date().toDateString()!==new Date(day+'T12:00').toDateString())save()}
setInterval(refresh,30000)
function speak(s){if(typeof Phone!=='undefined'&&Phone.speakText)return Phone.speakText(s,localStorage.lang==='ta-IN'?'ta':'en');let v=window.speechSynthesis?.getVoices().find(x=>x.localService&&x.lang.startsWith(localStorage.lang==='ta-IN'?'ta':'en'));if(v){let u=new SpeechSynthesisUtterance(s);u.voice=v;speechSynthesis.speak(u)}}
async function voice(){
if(typeof Phone!=='undefined')return nativeVoice()
if(listener){stopAudio();$('#reply').textContent='Listening stopped.';return}
let R=window.SpeechRecognition||window.webkitSpeechRecognition
try{
if(!R||!('processLocally' in R.prototype))throw Error()
let r=new R();r.processLocally=true;r.lang=localStorage.lang||'en-US';r.continuous=true
if(await R.available({langs:[r.lang],processLocally:true})!=='available'||locked||page!=='Today')throw Error()
listener=r
r.onresult=e=>{if(listener!==r)return
let s=e.results[e.resultIndex][0].transcript.trim().replace(/[.?!]+$/,'')
let m=s.match(/^(?:hey|hi|hello|ஹே|ஹாய்|ஹலோ)[ ,]+(?:d[. ]*s\b|டி *எஸ்)[ ,.]*(.*)/i)
if(!m)return
if(routeSpeech(m[1])||clockCommand(m[1])||beginVehicle(m[1]))return
const route=tabs.find(t=>m[1].toLowerCase()==='open '+t.toLowerCase())
if(route){go(route);return}
let msg=m[1]||(localStorage.lang==='ta-IN'?'வணக்கம், என்ன உதவி வேண்டும்?':'I’m here. How can I help?')
if(/^(my day|இன்றைய வேலை|இன்று என்ன வேலை|innaiku enna velai|inniku enna velai)$/i.test(m[1])){ask('my day');msg=reply}
else if(m[1]){$('main input').value=m[1];msg='Check the command and tap Ask.'}
$('#reply').textContent=msg;speak(msg)}
r.onend=()=>{if(listener===r){listener=null;if($('#reply'))$('#reply').textContent+=' · Mic off'}}
r.start();$('#reply').textContent='Listening locally. Say “Hey DS, my day”. Tap Listen to stop.'
}catch{listener=null;alert('Selected on-device speech recognition unavailable. Cloud recognition is disabled.')}}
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
