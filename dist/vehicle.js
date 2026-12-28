const vehicleFields=[
 ['plate','What is your vehicle registration number?','வாகன பதிவு எண் என்ன?'],
 ['branch','Which showroom and city handled the service?','எந்த ஊர், எந்த சர்வீஸ் சென்டர்?'],
 ['issue','What exactly happened? Include dates and any repair attempts.','என்ன பிரச்சனை? தேதி மற்றும் பழுது பார்த்த விவரங்களைச் சொல்லுங்கள்.'],
 ['sender','Which personal Gmail address should you send from?','எந்த ஜிமெயில் முகவரியிலிருந்து அனுப்ப வேண்டும்?'],
 ['name','How should you sign the complaint?','உங்கள் பெயர் என்ன?'],
 ['to','What is the verified service email for this branch?','சர்வீஸ் சென்டரின் சரியான மின்னஞ்சல் முகவரி என்ன?']
]
function vehicleIntent(s){
 if(!/\b(?:car|bike|vehicle|showroom|vandi)\b|கார்|பைக்|வண்டி|ஷோரூம்/i.test(s))return ''
 if(/pick.?up|collect|take back|edukka|எடுக்க/i.test(s))return 'Pickup'
 if(/complai|problem|issue|poor service|pugaar|புகார்|பிரச்ச/i.test(s))return 'Complaint'
 if(/service|servis|சர்வீஸ்/i.test(s))return 'Service'
 if(/number|registration|எண்/i.test(s))return 'Profile'
 return ''
}
function beginVehicle(s){
 const mode=vehicleIntent(s)
 if(!mode)return false
 const plate=s.match(/\b[A-Z]{2}\s*\d{1,2}\s*[A-Z]{1,3}\s*\d{3,4}\b/i)
 go('Vehicle')
 if(plate){
  const number=plate[0].replace(/\s/g,'').toUpperCase()
  if($('#plate').value!==number){$('#branch').value='';clearRecipient()}
  $('#plate').value=number
 }
 if(mode==='Service'||mode==='Pickup'){
  $('#visit').value=mode
  const result=readWhen(s)
  if(result.date)$('#visitDate').value=result.date
  if(result.time)$('#visitTime').value=result.time
  $('#visit').scrollIntoView()
  speak('Check the date and time and save the reminder.')
 }else{
  const details=s.match(/(?:complaint|complain|issue|புகார்)\s*(?:that |about |[:–-] )(.+)/i)
  if(details)$('#issue').value=details[1]
  if(mode==='Profile'){speak('Check the registration and save your profile.');return true}
  nextQuestion()
 }
 return true
}
function readWhen(s){
 s=s.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: (fifteen|thirty|forty five))? ([ap])\.?\s*m\b/gi,(_,h,m,a)=>unitWords.indexOf(h.toLowerCase())+(m?':'+amountWords(m):'')+' '+a+'m')
 const match=s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m|p\.?m)\b/i)
 const iso=s.match(/\b\d{4}-\d\d-\d\d\b/)
 let date=iso?.[0]||(/tomorrow|naalaiku|naalai|நாளை/i.test(s)?offsetDate(day,1):/today|inniku|இன்று/i.test(s)?day:'')
 let time=''
 if(match&&+match[1]>=1&&+match[1]<=12&&+(match[2]||0)<60)time=String(+match[1]%12+(/p/i.test(match[3])?12:0)).padStart(2,'0')+':'+(match[2]||'00')
 return {date,time}
}
function vehiclePage(){
 const profile=group('Vehicle')[0]||{}
 const fields=vehicleFields.map(([key,en,ta])=>{
  const promptText=localStorage.lang==='ta-IN'?ta:en
  return '<label style="flex-basis:100%">'+promptText+(key==='issue'?'<textarea rows=4 id=issue></textarea>':'<input autocomplete=off id="'+key+'" value="'+esc(profile[key]||'')+'" '+(key==='branch'?'oninput="clearRecipient()"':'')+'>')+'</label>'+button('Dictate',"dictate('"+key+"')")+(key==='to'?button('Find on Google','findBranch()')+button('Extract contact emails','extractContacts()'):'')
 }).join('')
 return '<section class=hero><h2>Service complaint</h2>'+button('Ask missing questions','nextQuestion()')+button('Guided voice','guideVehicle()')+button('Stop','endGuide()')+'<p id=question aria-live=polite>Use Dictate to answer each question, or type below.</p></section><div class="card desk" style="display:flex;flex-wrap:wrap;gap:8px">'+fields+
 '<p>Confirm the recipient on the official dealer website. Saving remembers one vehicle and branch on this device. Complaint details stay with each draft.</p>'+button('Save profile','rememberVehicle()')+button('Prepare email','prepareVehicle()')+(profile.id?act('Forget profile','removeEntry',profile):'')+'</div>'+
 '<h2>Service and pickup reminders</h2><div class=row><select id=visit><option>Service</option><option>Pickup</option></select><input type=date aria-label="Visit date" id=visitDate><input type=time aria-label="Visit time" id=visitTime>'+button('Dictate date and time',"dictate('visitTime')")+button('Save reminder','saveVisit()')+'</div><p>Use Calendar on each reminder for alerts outside DS.</p>'+rows(group('Task').filter(x=>x.vehicle))+
 '<h2>Saved complaints</h2><div id=reviewBox></div>'+group('Complaint').map(x=>item(x,x.date+' · '+x.to,act('Review','openComplaint',x))).join('')
}
function clearRecipient(){$('#to').value=''}
let guiding=false
function guideVehicle(){
 stopAudio()
 guiding=true
 nextQuestion()
}
function endGuide(){guiding=false;stopAudio()}
function nextQuestion(){
 const field=vehicleFields.find(([id])=>!$('#'+id).value.trim())
 const text=field?field[localStorage.lang==='ta-IN'?2:1]:'Review your details and select Prepare email.'
 $('#question').textContent=text
 if(field)$('#'+field[0]).focus()
 if(!field)guiding=false
 if(!guiding)return speak(text)
 const voice=window.speechSynthesis?.getVoices().find(v=>v.localService&&v.lang.startsWith(localStorage.lang==='ta-IN'?'ta':'en'))
 if(!voice){guiding=false;return dictate(field[0])}
 const u=new SpeechSynthesisUtterance(text)
 u.voice=voice
 u.onend=()=>{if(guiding&&page==='Vehicle'&&!document.hidden&&!locked)dictate(field[0],true)}
 u.onerror=()=>{guiding=false}
 speechSynthesis.speak(u)
}
function emailOK(s){return /^[a-z0-9_+.\-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s)}
function vehicleValues(){
 return Object.fromEntries(vehicleFields.map(([id])=>[id,$('#'+id).value.trim()]))
}
async function rememberVehicle(draft=false){
 const {issue,...p}=vehicleValues()
 if(!p.plate||draft&&(!issue||Object.values(p).some(v=>!v)))return nextQuestion()
 if([p.sender,p.to].some(v=>v&&!emailOK(v))||p.to&&p.sender.toLowerCase()===p.to.toLowerCase())return alert('Check both email addresses. They must be different.')
 if(p.to&&p.to!==group('Vehicle')[0]?.to&&!await DSRuntime.review('Have you verified '+p.to+' for '+p.branch+' on an official source?'))return
 const old=group('Vehicle')[0]
 const saved={...p,kind:'Vehicle',title:p.plate,date:day,id:old?.id||crypto.randomUUID()}
 if(old&&old.plate!==p.plate&&!await DSRuntime.review('Replace the saved vehicle profile with '+p.plate+'?'))return
 if(old)Object.assign(old,saved)
 else data.push(saved)
 if(!draft){persist();$('#question').textContent='Profile saved on this device.';return}
 const x={...p,...letter(p,issue),kind:'Complaint',date:day,id:crypto.randomUUID()}
 data.unshift(x);save();openComplaint(x.id)
}
function prepareVehicle(){return rememberVehicle(true)}
function letter(p,issue){
 return {title:'Service complaint for '+p.plate+' – '+p.branch,body:`Dear Service Manager,

I am writing about the service of my vehicle (${p.plate}) at ${p.branch}.

${issue}

Please review the service history and let me know how you will resolve this issue. Please confirm the complaint reference number, the next steps and the expected completion date. Please obtain my approval before carrying out any chargeable work.

Regards,
${p.name}`}
}
function openComplaint(id){
 const x=record(id)
 $('#reviewBox').innerHTML='<div class=card><p>Preferred sender · '+esc(x.sender)+'<br>To · '+esc(x.to)+'</p><label>Subject<input id=subject value="'+esc(x.title)+'"></label><label>Message<textarea rows=16 id=letter>'+esc(x.body)+'</textarea></label>'+act('Save changes','editComplaint',x)+act('Review in mail app','handoffComplaint',x)+act('Approve Gmail draft handoff','composeGmail',x)+'</div>'
 addVoiceControls();$('#reviewBox').scrollIntoView()
}
function editComplaint(id){
 const x=record(id)
 x.title=$('#subject').value.trim();x.body=$('#letter').value.trim();persist();return x
}
async function handoffComplaint(id){
 const x=editComplaint(id)
 if(!emailOK(x.to)||!emailOK(x.sender)||!x.title||!x.body)return alert('Check the draft.')
 if(cloudMode)return startBusiness({kind:'handoff',to:x.to,sender:x.sender,type:'Email',subject:x.title,text:x.body})
 if(!await DSRuntime.review('Open the mail app with this draft? Select '+x.sender+' there and verify the recipient before pressing Send.\n\nTo: '+x.to+'\n'+x.title+'\n\n'+x.body))return
 location.href='mailto:'+x.to+'?subject='+encodeURIComponent(x.title)+'&body='+encodeURIComponent(x.body)
}
async function findBranch(){
 const branch=$('#branch').value.trim()
 if(!branch)return alert('Enter the dealership and city first.')
 const q=branch+' official service contact email'
 if(await DSRuntime.review('Send this public search to Google? Check that it contains no personal information.\n'+q))window.open('https://www.google.com/search?q='+encodeURIComponent(q),'_blank','noopener,noreferrer')
}
function saveVisit(){
 const date=$('#visitDate').value,time=$('#visitTime').value
 if(!date||!time||new Date(date+'T'+time)<=new Date())return alert('Choose a future date and time.')
 const title=($('#visit').value==='Service'?'Vehicle service':'Collect vehicle')+' · '+($('#branch').value.trim()||$('#plate').value.trim()||'Service centre')
 if(cloudMode)return reviewWork('Vehicle',{title,date,time,vehicle:true})
 add({title,date,time,vehicle:true,kind:'Task'})
}
async function dictate(target,auto=false,R=desktopRecognizer(),language=null){
 if(!auto)stopAudio()
 const el=typeof target==='string'?$('#'+target):target
 try{
  if(!R||!('processLocally' in R.prototype))throw Error()
  const r=new R()
  r.lang=language||localStorage.lang||'en-US';r.processLocally=true
  const config={langs:[r.lang],processLocally:true}
  const state=await R.available(config)
  if(state==='downloadable'&&R.install&&await DSRuntime.review('Download the browser’s offline language pack?')){if(!await R.install(config))throw Error()}
  else if(state!=='available')throw Error()
  if(!el.isConnected||locked||document.hidden||(auto&&!guiding))return
  listener=r
  r.onresult=e=>{
   if(listener!==r||locked||!el.isConnected)return
   let text=e.results[0][0].transcript.trim().replace(/[.?!]$/,'')
   resetIdle()
   if(el.id==='visitTime'){
    const when=readWhen(text)
    $('#visitDate').value=when.date;el.value=when.time
    if(!when.date||!when.time)alert('Check the date and time. Try “tomorrow at 5 PM”.')
    return
   }
   if(el.id==='plate')text=text.toUpperCase().replace(/[ .-]/g,'')
   if(['sender','to'].includes(el.id))text=text.toLowerCase().replace(/ at /g,'@').replace(/ dot /g,'.').replace(/\s/g,'')
   if(el.id==='branch')clearRecipient()
   const wasEmpty=!el.value.trim()
   el.value=el.tagName==='TEXTAREA'&&el.value?el.value+' '+text:text
   el.dispatchEvent(new Event('input',{bubbles:true}))
   if(el.id==='chatInput'){if(typeof Phone==='undefined')reviewDictation(el,wasEmpty);else askBrain(true);return}
   if(vehicleFields.some(([id])=>id===el.id)){
    listener=null
    r.stop()
    nextQuestion()
   }
  }
  r.onerror=e=>{if(e.error!=='aborted')alert('Could not hear this answer. Check the microphone or type it.')}
  r.onend=()=>{if(listener===r)listener=null;el.style.outline=''}
  r.start();el.style.outline='3px solid #83b14c'
 }catch{listener=null;alert('Offline speech is unavailable for this language. You can still type your answer.')}
}
function addVoiceControls(){
 for(const el of document.querySelectorAll?.('main form input:not([type]),main form input[type=text],main form textarea,#letter,#subject')||[]){
  if(el.dataset.mic||el.closest('[data-kind=Ask]'))continue
  const mic=document.createElement('button');mic.type='button';mic.textContent='Dictate';mic.onclick=()=>dictate(el)
  el.after(mic);el.dataset.mic='yes'
 }
}
