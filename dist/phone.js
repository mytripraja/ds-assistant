// Android only exposes this bridge to the packaged local desk.
function phonePanel(){
 return mobileControls()+'<div class=card><b>Android · Offline voice</b><p>Enable once, say “Hey DS” and pause. When DS is visible and unlocked, say your command next. Otherwise tap the alert and unlock DS. Listening resumes after a wake. Tap Stop to finish.</p>'+
 button('Enable wake listener','startWake()')+button('Stop microphone','stopPhone()')+
 '<p>For a daily alarm, select repeat days in Clock.</p><input type=time id=clockTime value="07:00">'+button('Open Clock','setClock()')+'</div>'
}
async function startWake(){
 if(await DSRuntime.review('Keep the microphone active in the background until you tap Stop or Android stops the service? Audio is processed locally. This uses battery.')){
  stopAudio();Phone.wake(true)
 }
}
function stopPhone(){stopAudio();Phone.wake(false)}
function setClock(){
 const t=$('#clockTime').value
 if(t)Phone.alarm(...t.split(':').map(Number))
}
function nativeVoice(){
 stopAudio()
 const r=listener={abort:()=>Phone.cancel()}
 $('#reply').textContent='Listening · say your command'
 r.onresult=e=>{
  const s=e.results[0][0].transcript.trim().replace(/^(hey|hi|hello) d[. ]*s\b[ ,.]*/i,'').replace(/[.?!]+$/,'')
  if(!s){$('#reply').textContent='Tap Listen and say your command.';return}
  if(routeSpeech(s)||clockCommand(s)||beginVehicle(s))return
  const tab=tabs.find(t=>s.toLowerCase()==='open '+t.toLowerCase())
  if(tab)return go(tab)
  if(/^(my day|இன்று என்ன வேலை|inniku enna velai)$/i.test(s)){ask(s);speak(reply);return}
  if(/^price of /i.test(s)){ask(s);speak(reply);return}
  go('Chat')
  $('#chatInput').value=s
  askBrain(true)
 }
 r.onerror=()=>{$('#reply').textContent='Check your offline language pack and microphone permission, then retry.'}
 Phone.hear(localStorage.lang||'en-US')
}
if(typeof Phone!=='undefined'){
 window.dsWake=()=>{
  if(locked||document.hidden||listener||chatBusy)return
  if(page==='Today')nativeVoice()
  if(page==='Chat')dictate('chatInput')
 }
 window.dsHeard=text=>{
  const r=listener
  if(!r||locked||document.hidden)return
  if(!text)listener=null
  if(text)r.onresult?.({results:[[{transcript:text}]],resultIndex:0})
  else r.onerror?.({error:'unavailable'})
  if(listener===r)listener=null
  r.onend?.()
 }
 window.SpeechRecognition=class {
  get processLocally(){return true}
  set processLocally(v){}
  static available(){return Promise.resolve('available')}
  start(){Phone.hear(this.lang)}
  abort(){Phone.cancel()}
  stop(){}
 }
}
async function composeGmail(id){
 const x=editComplaint(id)
 if(!emailOK(x.sender)||!emailOK(x.to)||!x.title||!x.body)return alert('Check sender, recipient, subject and message.')
 if(!await DSRuntime.review('Share this draft with Gmail? The compose URL can appear in browser history. Verify the From account before sending.\n\nFrom: '+x.sender+'\nTo: '+x.to+'\n'+x.title+'\n\n'+x.body))return
 const q=new URLSearchParams({authuser:x.sender,view:'cm',fs:'1',to:x.to,su:x.title,body:x.body})
 const url='https://mail.google.com/mail/?'+q
 if(typeof Phone!=='undefined')location.href=url
 else window.open(url,'_blank','noopener,noreferrer')
}

function sharedPanel(){
 if(typeof Phone==='undefined'||!Phone.pending())return ''
 return '<section id=shared class=card><h2>Review shared text</h2><p>Remove personal codes and check the contents before saving.</p><textarea id=fromApp rows=4>'+esc(Phone.pending())+'</textarea>'+
 ['Note','Task','Billing request','Transaction','Discard'].map(k=>button(k,"fileShared('"+k+"')")).join(' ')+'</section>'
}
async function fileShared(kind){
 const title=$('#fromApp').value.trim()
 if(kind==='Discard'){Phone.discard();$('#shared').remove();return}
 if(!title||/\b(otp|pin|password|passcode)\b/i.test(title))return alert('Remove codes or passwords first.')
 if(kind==='Billing request'&&!await DSRuntime.review('Save for '+company+'? Choose the correct company in Billing before saving.'))return
 Phone.discard()
 if(kind==='Transaction'){
  go('Accounts');$('#alertText').value=title;$('#alertText').scrollIntoView();return
 }
 add({kind:kind==='Billing request'?'Request':kind,title,date:day,...(kind==='Billing request'?{company}:{})})
}
if(typeof Phone!=='undefined')window.dsShare=()=>{
 if(locked)return
 $('#shared')?.remove()
 $('main').insertAdjacentHTML('afterbegin',sharedPanel())
}
async function localReply(s){
 const model=globalThis.LanguageModel
 if(!model||locked)return
 let session
 try{
  if(await model.availability()!=='available')throw Error()
  session=await model.create({initialPrompts:[{role:'system',content:'You are DS, an offline writing assistant. Respond concisely. You cannot take actions, access accounts, or browse. Never claim you performed any action. Ask for missing facts instead of guessing.'}]})
  const answer=await session.prompt(s)
  if(!locked&&page==='Today'&&$('#reply'))$('#reply').textContent=answer
 }catch{if(!locked&&$('#reply'))$('#reply').textContent='On-device AI unavailable. Use a supported browser with a local model installed.'}
 finally{session?.destroy()}
}
function clockCommand(text){
 if(typeof Phone==='undefined'||!/(?:\balarm\b|அலாரம்)/i.test(text))return false
 const {time}=readWhen(text)
 if(time)$('#clockTime').value=time
 $('#clockTime').scrollIntoView()
 $('#reply').textContent='Check the time, then tap Open Clock and select any repeat days.'
 return true
}
