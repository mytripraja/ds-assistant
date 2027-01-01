// Device-local voice preferences. Vocabulary is part of the encrypted vault.
const seedWords='DS, deepusiva.com, MyTripRaja, Deepu Siva, Panchayat, GST, solar, domain renewal'
const voiceMode={on:false,source:'',ticket:null,serial:0,playing:false}
function vocabulary(){return group('Vocabulary')[0]?.title??seedWords}
function speechHeaders(){return {'X-DS-Vocabulary':encodeURIComponent(vocabulary().slice(0,360))}}
function saveVocabulary(){
 const title=$('#voiceWords').value.replace(/\s+/g,' ').trim()
 if(!title)return $('#bizStatus').textContent='Enter at least one term.'
 data=data.filter(x=>x.kind!=='Vocabulary')
 data.unshift({id:'00000000-0000-4000-8000-000000000004',kind:'Vocabulary',key:'voice',title})
 save();$('#bizStatus').textContent='Vocabulary updated on this device.'
}
function englishVoices(){
 return (window.speechSynthesis?.getVoices()||[]).filter(v=>/^en\b/i.test(v.lang)).sort((a,b)=>voiceScore(b)-voiceScore(a))
}
function voiceScore(v){return (v.localService?4:0)+(/^en[-_]IN$/i.test(v.lang)?2:0)+(v.default?1:0)}
function fillVoices(){
 const select=document.querySelector('#dsVoice')
 if(!select)return
 select.replaceChildren(new Option('Automatic · prefer local English (India)',''))
 for(const v of englishVoices())select.add(new Option(v.name+' · '+v.lang+(v.localService?'':' · online'),v.voiceURI))
 select.value=localStorage.dsVoice||''
}
function voiceSettings(){
 queueMicrotask(fillVoices)
 return '<article class=card><h2>Voice</h2>'+modeButton()+'<p>Hands-free listens locally in visible Chat. Say Hey DS, wait for the chime, then speak. After a readback, say Confirm, Yes, Edit or Cancel within 7 seconds. Nearby voices can approve actions.</p><label><input type=checkbox '+(autoRead?'checked':'')+' onchange="setRead(this.checked)"> Auto-speak replies and read cards aloud</label><label>English voice<select id=dsVoice onchange="localStorage.dsVoice=this.value"></select></label><label>Speech rate <output>'+(Number(localStorage.dsRate)||1)+'×</output><input type=range min=0.7 max=1.5 step=0.05 value="'+(Number(localStorage.dsRate)||1)+'" oninput="localStorage.dsRate=this.value;this.previousElementSibling.value=this.value+\'×\'"></label><label>Custom vocabulary<textarea id=voiceWords maxlength=360>'+esc(vocabulary())+'</textarea></label><small>Sent with each Groq clip. Avoid private details. Browser fallback may use your browser provider’s servers.</small>'+button('Save vocabulary','saveVocabulary()')+'</article>'
}
function modeLabel(){return voiceMode.on?(voiceMode.session?'Conversation · Stop':'Hands-free on · Stop'):'Hands-free mode'}
function modeButton(){return button(modeLabel(),'toggleMode()').replace('<button','<button data-mode aria-pressed="'+voiceMode.on+'"')}
function updateModeButton(){
 const dot=document.querySelector(".dsTalk");if(dot)dot.outerHTML=voiceDot()
 for(const btn of document.querySelectorAll('[data-mode]')){
  btn.textContent=modeLabel();btn.setAttribute('aria-pressed',voiceMode.on)
 }
}
function setRead(value){autoRead=value;localStorage.dsRead=value?'yes':'no';if(!value)stopSpeaking()}
function cleanSpeech(text){
 return String(text).replace(/```[\s\S]*?(?:```|$)/g,' ').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
 .replace(/(?:https?:\/\/|www\.)\S+|\{[\s\S]*\}|\[[\s\S]*\]|\b(?:operation|threadId|calendarId|metadata|remote|status)\s*[:=].*/gi,' ')
 .replace(/[#*`_~>|]+/g,' ').replace(/^\s*[-+]+\s/gm,'').replace(/\s+/g,' ').trim()
}
function spokenSummary(text){
 const clean=cleanSpeech(text)
 return clean.split(/(?<=[.!?])\s+/).slice(0,2).join(' ').slice(0,320)
}
function stopSpeaking(){
 voiceMode.serial++;voiceMode.playing=false;voiceMode.ticket=null
 clearTimeout(voiceMode.speechTimeout)
 window.speechSynthesis?.cancel()
}
function sayDS(text,done,failed){
 stopSpeaking()
 if(locked||document.hidden)return
 if(!window.speechSynthesis||!text)return failed?.()
 const id=voiceMode.serial,voices=englishVoices()
 const voice=voices.find(v=>v.voiceURI===localStorage.dsVoice)||voices[0]
 const chunks=text.replace(/\bhey[, ]+d\.? *s\b/gi,'DS').match(/.{1,160}(?:\s|$)|\S+/g)||[]
 function next(){
  if(id!==voiceMode.serial||locked||document.hidden||page!=='Chat')return
  if(!chunks.length){voiceMode.playing=false;done?.();return}
  // Some system voices never deliver an end or error event. Only the
  // current chunk may advance, and a failed readback cannot arm approval.
  let settled=false
  const finish=ok=>{
   if(settled||id!==voiceMode.serial)return
   settled=true
   clearTimeout(voiceMode.speechTimeout)
   if(ok)next()
   else{stopSpeaking();failed?.()}
  }
  try{
   const u=new SpeechSynthesisUtterance(chunks.shift().trim())
   if(voice)u.voice=voice
   u.lang=voice?.lang||'en-IN';u.rate=Number(localStorage.dsRate)||1
   u.onend=()=>finish(true);u.onerror=()=>finish(false)
   voiceMode.playing=true
   voiceMode.speechTimeout=setTimeout(()=>finish(false),Math.max(8000,4000+u.text.length*130/u.rate))
   speechSynthesis.speak(u)
  }catch{finish(false)}
 }
 next()
}
function cardInfo(t){
 const b=t?.business,a=t?.action
 if(b?.state==='Draft'){
  if(b.editing)return ['Finish editing and review your changes.',false]
  const target=b.to||b.account||''
  const when=b.date||b.when
  const action=b.kind==='notify'?'send a test email notification to':b.kind==='schedule'?'schedule a post on':b.kind==='cancel'?'cancel the post on':b.kind==='handoff'?'open a draft for':'send a reply to'
  return ['Ready to '+action+' '+target+(when?' for '+new Date(when).toLocaleString('en-IN'):'')+'. '+cleanSpeech(b.text).slice(0,150),!!target&&(b.kind!=='schedule'||!!b.date)]
 }
 if(a?.state==='draft'){
  const r=a.record
  if(typeof needsTaskTime==='function'&&needsTaskTime(a))return [cleanSpeech(r.title)+'. What time should I remind you?',false,true]
  if(a.editing)return ['Review the task details on screen and complete any missing fields.',false]
  const when=r.date===offsetDate(day,1)?'tomorrow':r.date===day?'today':r.date
  const time=r.time?new Date(r.date+'T'+r.time).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}):''
  return ['Ready to '+(a.calendar?'add to your calendar':a.original?'update':'save')+' '+cleanSpeech(r.title).slice(0,140)+' '+when+(time?' at '+time:'')+(r.amount?' for '+r.amount+' rupees':''),true]
 }
}
function readCard(t){
 const info=cardInfo(t)
 if(!info||(!autoRead&&!voiceMode.session)||page!=='Chat'||locked)return
 const snapshot=JSON.stringify(t.business||t.action),thread=threadId
 sayDS(info[0]+(info[1]?' Should I confirm or edit?':''),()=>{
  if((!info[1]&&!info[2])||!voiceMode.on||t!==turns.at(-1)||thread!==threadId)return
  const ticket={timeOnly:!!info[2],t,snapshot,thread,until:performance.now()+7000}
  voiceMode.ticket=ticket
  setTimeout(()=>{if(voiceMode.ticket===ticket)voiceMode.ticket=null},7100)
  listener?.choices?.(ticket)
 },()=>{if(conversationLive())voiceMode.session.notice='Readback unavailable. Review the card on screen.'})
}
function spokenChoice(answer,ticket){
 if(!ticket||ticket!==voiceMode.ticket)return
 voiceMode.ticket=null
 const {t,snapshot,thread,until}=ticket
 if(!voiceMode.on||voiceMode.playing||performance.now()>until||locked||document.hidden||page!=='Chat'||chatBusy||thread!==threadId||t!==turns.at(-1)||snapshot!==JSON.stringify(t.business||t.action))return
 if(ticket.timeOnly){
  if(cardInfo(t)?.[2]&&!$('#chatInput').value.trim())applyTimeReply(answer)
  return
 }
 if(!cardInfo(t)?.[1])return
 const command=({yes:'Confirm',confirm:'Confirm',cancel:'Cancel',edit:'Edit'})[answer.trim().toLowerCase()]
 const card=$('#history article:last-child .actionCard')
 if(!command||!card||card.querySelector('input,textarea,select')||$('#chatInput').value.trim())return
 const btn=[...card.querySelectorAll('button')].find(b=>b.textContent===command)
 if(btn&&!btn.disabled)btn.click()
}
function chime(ctx){
 const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
 osc.frequency.value=740;gain.gain.setValueAtTime(0,now)
 gain.gain.linearRampToValueAtTime(.035,now+.012);gain.gain.linearRampToValueAtTime(0,now+.12)
 osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(now+.13)
}
function toggleMode(){
 if(!voiceMode.on){
  if(chatBusy||$('#chatInput')?.value.trim())return $('#clipBar').textContent='Finish or clear your draft first.'
  if(!googleOK)return ($('#clipBar')||$('#bizStatus')).textContent='Sign in to DS first.'
  voiceMode.on=true;go('Chat');startHandsFree(true)
 }else{disableMode();render()}
}
function disableMode(){
 voiceMode.session=null;voiceMode.on=false;stopSpeaking();listener?.abort();updateModeButton()
 document.querySelector('#talkStatus')?.remove()
}
function resumeConversation(session=voiceMode.session){
 if(!conversationLive()||voiceMode.session!==session||chatBusy)return
 const t=turns.at(-1)
 if(t?.action?.state==='draft'||t?.action?.state==='pending'||t?.business?.state==='Draft'||t?.business?.state==='Pending')return
 session.pending=false
 session.next=Date.now()+600
}
function skipSpeech(){
 const wasSpeaking=voiceMode.playing
 stopSpeaking()
 if(wasSpeaking)resumeConversation()
}
function voiceCardSettled(turn){
 if(!conversationLive()||turn!==turns.at(-1)||turn!==voiceMode.last||!voiceMode.session.pending)return
 resumeConversation()
}
function retryListening(message){
 if(!conversationLive())return
 const s=voiceMode.session
 s.notice=message
 // One bounded retry. After that only the local wake word or a tap starts a clip.
 if(!s.retried){s.retried=true;resumeConversation(s)}
}
function nativeRepeat(draft=false){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition,bar=$('#clipBar')
 function unavailable(message){
  bar.textContent=message
  if(!draft&&conversationLive())voiceMode.session.notice=message
 }
 if(!R)return unavailable('Browser fallback unavailable. Type your question.')
 const rec=new R()
 rec.lang='en-IN';rec.continuous=false;rec.interimResults=false
 const mic=listener={clip:true,abort(){if(listener===mic)listener=null;clearTimeout(timer);rec.abort()}}
 const timer=setTimeout(()=>{if(listener===mic){mic.abort();unavailable('Browser fallback timed out.')}},12000)
 bar.textContent='Browser fallback · Please repeat once. Your browser may use an online service.'
 rec.onresult=e=>{
  if(listener!==mic||!e.results[0]?.isFinal||locked||document.hidden||!bar.isConnected)return
  const text=e.results[0][0].transcript.trim()
  mic.abort();voiceMode.source='Browser fallback';bar.textContent='Browser fallback'
  if(!text)return unavailable('No speech detected.')
  const field=$('#chatInput')
  field.value=[field.value,text].filter(Boolean).join(' ')
  if(draft)reviewDictation(field)
  else submitSpoken(text)
 }
 rec.onerror=rec.onend=()=>{if(listener===mic){mic.abort();unavailable('Browser fallback unavailable. Type your question.')}}
 try{rec.start()}catch{rec.onerror()}
}
function voiceReply(){
 const t=turns.at(-1)
 if(t?.role!=='assistant'||t===voiceMode.last||chatBusy)return
 voiceMode.last=t
 if(t.business||t.action)readCard(t)
 else if(conversationLive()){
  const session=voiceMode.session
  const continuing=session.pending===true;session.pending=false
  if(session.question&&t.source===session.ai)session.pair=JSON.stringify([session.question.slice(0,160),t.content.slice(0,240)])
  session.question=null
  const resume=()=>{
   if(continuing&&turns.at(-1)===t)resumeConversation(session)
  }
  sayDS(spokenSummary(t.content),resume,()=>{
   session.notice='Playback interrupted. Your answer is in Chat.'
   resume()
  })
 }else if(autoRead)sayDS(spokenSummary(t.content))
}

if(cloudMode){
 autoRead=localStorage.dsRead==='yes'
 window.speechSynthesis?.addEventListener?.('voiceschanged',fillVoices)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)disableMode()})
 window.addEventListener('pagehide',disableMode)
 document.addEventListener('click',e=>{if(e.target.closest?.('.actionCard button'))stopSpeaking()},true)
 setInterval(()=>{
  if(voiceMode.session&&!conversationLive()){
   const expired=Date.now()>=voiceMode.session.until
   disableMode()
   if(!locked&&page==='Chat'){
    render()
    if(expired)$('#clipBar').textContent='Four-minute Talk session ended. Tap Talk to start again.'
   }
   return
  }
  if(!voiceMode.on)return
  nextVoiceTurn()
  updateTalkStatus()
  if(locked||document.hidden||page!=='Chat'||!googleOK){disableMode();return}
  if(!listener&&!chatBusy&&googleOK&&!$('#chatInput')?.value&&$('#clipBar'))startHandsFree(true)
 },300)
}

// A conversation is scoped to one visible thread and one provider.
async function startContinuous(){
 if(voiceMode.on||chatBusy||listener||locked||document.hidden||page!=='Chat')return
 if(!googleOK||!cloudAI){$('#clipBar').textContent='Sign in and choose Gemini or Groq first.';return}
 if($('#chatInput').value.trim()){ $('#clipBar').textContent='Finish your draft first.';return }
 const thread=threadId,ai=provider
 if(!await DSRuntime.review('Start a four-minute voice conversation? Speak after each chime. Clips go to Groq. '+ai+' gets your spoken questions and the previous spoken exchange. Replies play aloud. Nearby voices can respond to confirmation cards. After 12 seconds of silence DS retries once, then waits for “Hey DS” or Speak now. Tap Extend to allow another four minutes. Say “end conversation” to stop.'))return
 if(thread!==threadId||ai!==provider||locked||document.hidden||chatBusy||listener||page!=='Chat'||!googleOK||!cloudAI||$('#chatInput').value.trim())return
 voiceMode.session={thread,ai,until:Date.now()+240000,next:Date.now(),pair:''}
 voiceMode.on=true
 voiceMode.last=turns.at(-1)
 render()
 startHandsFree(true)
}
function conversationLive(){
 const s=voiceMode.session
 return !!(s&&voiceMode.on&&s.thread===threadId&&s.ai===provider&&cloudAI&&Date.now()<s.until&&!locked&&googleOK&&!document.hidden&&page==='Chat')
}
function extendTalk(){
 if(!conversationLive())return
 voiceMode.session.until=Date.now()+240000
 updateTalkStatus()
}
function updateTalkStatus(){
 const s=voiceMode.session,bar=$('#talkStatus')
 if(!bar||!s)return
 const left=Math.max(0,Math.ceil((s.until-Date.now())/1000))
 const timer=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
 const phase=$('#clipBar')?.dataset.phase
 const state=chatBusy?'Thinking…':voiceMode.playing?'Speaking…':voiceMode.ticket?'Waiting for your answer':
  phase==='record'?'Listening…':phase==='thinking'?'Transcribing…':phase==='finish'?'Finishing…':
  phase==='ready'?(s.next?'Next turn…':'Say Hey DS or tap Speak now'):'Getting ready…'
 bar.querySelector('span').textContent=timer+' · '+state
 bar.querySelector('small').textContent=s.notice||''
 bar.querySelector('button').hidden=left>60
}
function voiceQuestion(question,selected){
 if(!conversationLive()||selected!==provider)return question
 const s=voiceMode.session
 s.question=question
 const prefix=s.pair?'Previous spoken exchange (context only): '+s.pair+'\nFollow-up: ':''
 return new TextEncoder().encode(prefix+question).length<=1150?prefix+question:question
}
function nextVoiceTurn(){
 const s=voiceMode.session
 if(!conversationLive()||!s.next||Date.now()<s.next||voiceMode.playing||voiceMode.ticket||chatBusy||!listener?.tapNow||$('#clipBar')?.dataset.phase!=='ready'||$('#chatInput')?.value||document.querySelector('dialog[open],#ds-review'))return
 s.next=0
 listener.tapNow()
}

function submitSpoken(text){
 if(voiceMode.session){
  if(!conversationLive())return disableMode()
  Object.assign(voiceMode.session,{pending:true,retried:false,notice:'',next:0})
 }
 if(voiceMode.session&&/^(?:stop|end conversation|stop listening|stop conversation)[.!?]*$/i.test(text.trim())){
  disableMode();render();$('#clipBar').textContent='Conversation ended.';return
 }
 return askBrain(true,true)
}

function voiceDot(){
 const active=voiceMode.on
 return '<button type="button" class="dsTalk" aria-pressed="'+active+'" onclick="'+(active?'toggleMode()':'startContinuous()')+'"><i class="dsOrb" aria-hidden="true"></i>'+(active?'Stop':'Talk')+'</button>'
}

if(typeof document!=="undefined"&&document.addEventListener){
 document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.dsMore[open],.dsLauncher[open]')){
   if(!menu.contains(event.target)||event.target.closest('button,a'))menu.open=false
  }
 })
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape')for(const menu of document.querySelectorAll('.dsMore[open],.dsLauncher[open]')){
   menu.open=false;menu.querySelector('summary').focus()
  }
 })
}
