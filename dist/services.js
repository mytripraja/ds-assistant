let keepContext=true
// Session-only Google grants. No provider tokens or results in the synced vault.
const services={
 Gmail:['gmail.readonly','Recent inbox subjects, senders and snippets'],
 Calendar:['calendar.events.readonly','Upcoming events on your primary calendar'],
 Contacts:['contacts.readonly','Names and email addresses'],
 Drive:['drive.metadata.readonly','Recently modified file names'],
 Docs:['drive.metadata.readonly','Recently modified documents'],
 Sheets:['drive.metadata.readonly','Recently modified spreadsheets'],
 Forms:['drive.metadata.readonly','Recently modified forms'],
 WhatsApp:['server','Business phone profile · personal chats use Inbox Link'],
 MetaAds:['server','Last 7 days · spend, clicks and impressions'],
 Facebook:['server','Recent conversations on a managed Page'],
 Instagram:['server','Professional inbox via a linked Facebook Page'],
 Notion:['server','Pages shared with your integration'],
 Notes:['Notes','Your encrypted DS notes'],
 Finance:['Payments','Saved loans and payments · no live bank access'],
 Messages:['Inbox','Review previews from DS Inbox Link or Android']
}
const webClient="260026788439-tshkjct2lvfi5vad731pq7d3m7vumlu2.apps.googleusercontent.com"
const grants=new Map()
// Only opted-in, read-only grants survive a short auto-lock in this tab.
const previewNames=['Gmail','Calendar','Contacts','Drive','Docs','Sheets','Forms']
function disconnectPreview(name){
 grants.delete(name)
 sessionStorage.removeItem('dsPreview.'+name)
}
async function savePreview(name,grant){
 if(!previewNames.includes(name)||!sessionStorage.dsRememberPreviews)return
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('preview:'+name)},key,enc.encode(JSON.stringify(grant)))
 if(!locked&&grants.get(name)===grant&&sessionStorage.dsRememberPreviews)sessionStorage.setItem('dsPreview.'+name,b64(iv)+'.'+b64(new Uint8Array(encrypted)))
}
function installPreview(name,grant){
 grants.set(name,grant)
 setTimeout(()=>{
  if(grants.get(name)===grant){disconnectPreview(name);if(!locked&&page==='Connections')render()}
 },grant.until-Date.now())
}
async function restorePreviews(){
 if(!sessionStorage.dsRememberPreviews)return
 for(const name of previewNames){
  const item=sessionStorage.getItem('dsPreview.'+name)
  if(!item)continue
  try{
   const [iv,body]=item.split('.')
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(iv),additionalData:enc.encode('preview:'+name)},key,un64(body))
   const grant=JSON.parse(new TextDecoder().decode(plain))
   if(grant.until>Date.now()&&grant.token){installPreview(name,grant);continue}
  }catch{}
  disconnectPreview(name)
 }
}
function rememberPreviews(enable){
 if(enable)sessionStorage.dsRememberPreviews='yes'
 else{
  sessionStorage.removeItem('dsRememberPreviews')
  for(const name of previewNames)sessionStorage.removeItem('dsPreview.'+name)
 }
}
let consentWindow
function metaPreference(primary=false){
 const checked=primary?localStorage.dsRememberMeta==='yes':$('#rememberMeta').checked
 return '<label class=connectionChoice><input '+(primary?'id=rememberMeta ':'')+'data-meta-choice type=checkbox onchange="syncMetaChoice(this.checked)" '+(checked?'checked':'')+'>Keep Meta connected on this private device for up to 30 days if Meta allows it.</label>'
}
function syncMetaChoice(checked){
 for(const input of document.querySelectorAll('[data-meta-choice]'))input.checked=checked
}
function phoneLink(path,label){
 return '<a class="phoneLink" href="intent://review/'+path+'#Intent;scheme=dsphone;package=app.ds.handoff;end">'+label+'</a>'
}
function lightNames(){
 return ['Mi light','Wipro light','realme light','Bedroom light','Living room light','Kitchen light','Hall light','Office light','All lights']
}
function lightRequest(text){
 const q=text.toLowerCase().trim().replace(/^(?:hey ds[, ]+)?(?:can you |could you )?(?:please )?/,'').replace(/[.!?]+$/,'').replace(/\breal me\b/g,'realme').replace(/\bme light\b/g,'mi light').replace(/\bbulb\b/g,'light').replace(/\s+/g,' ')
 const status=q.match(/^(?:is |check (?:if )?|show |what(?: is|'s) |how bright is |tell me )?(?:the |my )?(?:(?:status|brightness) (?:of )?(?:the |my )?)?(mi|wipro|realme) light(?: status| brightness| on or off| switched on| switched off| turned on| turned off| is on| is off| on| off)?$/)
 if(status&&(/^(?:is |check |show |what|how bright |tell me )/.test(q)||/\b(?:status|brightness)\b/.test(q)))return {target:lightNames().find(n=>n.toLowerCase()===status[1]+' light'),mode:'status'}
 const match=q.match(/^(?:turn|switch) (on|off) (?:the |my )?(.+)$/)||q.match(/^set (?:the |my )?(.+) to (\d{1,3}) ?(?:%|percent)$/)
 const reverse=q.match(/^(?:turn |switch )?(?:the |my )?(.+) (on|off)$/)
 if(!match&&!reverse)return
 const [name,mode]=reverse?[reverse[1],reverse[2]]:/^\d+$/.test(match[2])?[match[1],Number(match[2])]:[match[2],match[1]]
 const target=lightNames().find(n=>n.toLowerCase()===name)
 if(!target||typeof mode==='number'&&(mode<1||mode>100))return
 return {target,mode}
}
function lightPanel(request){
 if(request?.mode==='status')return request.target==='Mi light'?phoneLink('mi/status','Check Mi light'):phoneLink('alexa','Open Alexa')
 const target=request?.target||'Mi light',mode=request?.mode||'on'
 return '<section class="lightPanel"><b>Light controls</b><small>Use the exact name in the Alexa app. These are presets, not detected devices.</small>'+
 '<label>Light<select aria-label="Light" onchange="showLampOptions(this)">'+lightNames().map(n=>'<option '+(n===target?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
 '<label>Action<select aria-label="Light action">'+['on','off','brightness'].map(n=>'<option '+(n===(typeof mode==='number'?'brightness':mode)?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
 '<label>Brightness (%)<input type=number min=1 max=100 step=1 value="'+(Number.isInteger(mode)?mode:50)+'"></label>'+
 '<button type=button onclick="reviewLight(this)">Review command</button><small role=status></small>'+
 '<div class=miDirect '+(target==='Mi light'?'':'hidden')+'><b>Silent control · DS Phone 1.2</b><small>For compatible Mi bulbs with Yeelight LAN Control enabled. Use the same trusted Wi-Fi and enter the bulb IP on your phone.</small>'+phoneLink('mi/status','Check Mi light')+'<button type=button onclick="openLamp(this)">Review silent change</button></div>'+
 '<details><summary>Set up your lights</summary>Pair each bulb in its manufacturer’s app. In Alexa, link the supported skill for that model and discover devices. Match the names above and test by voice first. Use the same room group in Alexa for multiple lights.</details></section>'
}
function showLampOptions(select){
 select.closest('.lightPanel').querySelector('.miDirect').hidden=select.value!=='Mi light'
}
function openLamp(button){
 const panel=button.closest('.lightPanel'),[light,mode]=panel.querySelectorAll('select'),level=panel.querySelector('input')
 if(locked||light.value!=='Mi light')return
 const action=mode.value==='brightness'?level.value:mode.value
 if(!/^(on|off|[1-9][0-9]?|100)$/.test(action)){
  panel.querySelector('[role=status]').textContent='Choose a brightness from 1 to 100 percent.'
  return
 }
 panel.querySelector('[role=status]').textContent='Check status and confirm in DS Phone 1.2. No change verified here.'
 location.href='intent://review/mi/'+action+'#Intent;scheme=dsphone;package=app.ds.handoff;end'
}
function reviewLight(button){
 if(locked)return
 const panel=button.closest('.lightPanel'),[light,action]=panel.querySelectorAll('select'),level=panel.querySelector('input')
 const name=light.value,mode=action.value,status=panel.querySelector('[role=status]')
 if(!lightNames().includes(name)||!['on','off','brightness'].includes(mode))return
 if(mode==='brightness'&&(!level.value||!level.reportValidity())){status.textContent='Choose 1 to 100 percent.';return}
 const command='Alexa, '+(mode==='brightness'?'set '+name+' to '+Number(level.value)+' percent':'turn '+mode+' '+name)
 const d=document.createElement('dialog')
 d.className='lightReview'
 d.innerHTML='<strong></strong><p>Your phone will say this aloud. Nearby Alexa devices may respond. Talk will stop. Verify the result in Alexa.</p><button type=button>Speak to Alexa</button> <button type=button>Edit</button> <button type=button>Cancel</button>'
 d.querySelector('strong').textContent=command
 const [speak,edit,cancel]=d.querySelectorAll('button')
 edit.onclick=()=>{d.close();light.focus()}
 cancel.onclick=()=>{d.close();status.textContent='Cancelled. Nothing spoken.'}
 d.onclose=()=>d.remove()
 speak.onclick=e=>{
  if(!e.isTrusted||locked||document.hidden||!panel.isConnected||!d.open)return
  d.close()
  const voice=englishVoices().find(v=>v.localService)
  if(!voice){status.textContent='No local English voice available. Say the command yourself near the Echo.';return}
  disableMode()
  const utterance=new SpeechSynthesisUtterance(command)
  utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=.9
  status.textContent='Speaking…'
  utterance.onend=()=>status.textContent='Spoken. Check the light or Alexa for the result.'
  utterance.onerror=()=>status.textContent='Playback interrupted. Check the light before retrying.'
  window.speechSynthesis.speak(utterance)
 }
 document.body.append(d);d.showModal();edit.focus()
}
function timerDuration(raw){
 const words='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
 const tens={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90}
 const q=raw.toLowerCase().replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?\b/g,(_,t,u)=>String(tens[t]+(u?words.indexOf(u):0))).replace(/\bhalf an hour\b/g,'30 minutes').replace(/\ban? (hour|minute|second)\b/g,'1 $1').replace(/\b[a-z]+\b/g,w=>words.includes(w)?String(words.indexOf(w)):w).replace(/(\d)-(?=[a-z])/g,'$1 ').replace(/\s+and\s+/g,' ').trim()
 const m=q.match(/^(?:(\d{1,5})\s*(?:hours?|hrs?|h)\s*)?(?:(\d{1,5})\s*(?:minutes?|mins?|m)\s*)?(?:(\d{1,5})\s*(?:seconds?|secs?|s))?$/)
 if(!m)return 0
 const seconds=Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0)
 return seconds<=86400?seconds:0
}
function timerLabel(n){
 return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map((v,i)=>v?v+' '+['hour','minute','second'][i]+(v===1?'':'s'):'').filter(Boolean).join(' ')
}
function timerTurn(text){
 const q=text.toLowerCase().replace(/^(?:hey ds[, ]+)?(?:(?:can|could) you )?(?:please )?/,'').replace(/[.!?]+$/,'').trim()
 const last=turns.at(-1)
 const waiting=last?.role==='assistant'&&last.timerSeconds===0
 const show=/^(?:show|view|open|check|manage|stop|pause|cancel) (?:my |the )?timers?$/.test(q)
 const m=q.match(/^(?:(?:set|start|create) (?:me )?(?:a |the )?)?(?:timer|countdown)(?: (?:for )?(.+))?$/)||q.match(/^(?:set|start|create) (?:a )?(.+) timer$/)
 const n=timerDuration(m?.[1]||q.replace(/^for /,''))
 if(!show&&!m&&!(waiting&&n))return false
 if(waiting)delete last.timerSeconds
 turns.push({role:'user',content:text},show?{role:'assistant',content:'Open Clock to view, pause or cancel timers.',showTimers:true}:
 {role:'assistant',content:n?'Set a timer for '+timerLabel(n)+'? Finish in Android Clock.':'How long? Say a duration such as ten minutes, up to 24 hours.',timerSeconds:n})
 updateChat()
 return true
}
function timerCard(t,i){
 if(t.showTimers)return phoneLink('timers','View timers')
 const n=t.timerSeconds
 if(!Number.isInteger(n)||n<0||n>86400)return ''
 return '<section class="actionCard timerCard"><strong>Countdown · DS Phone 1.4</strong>'+
 (n?phoneLink('timer/'+n,'Confirm · Open Clock')+button('Edit','editTimer('+i+')'):'<input aria-label="Timer duration" placeholder="10 minutes 30 seconds" maxlength="60">'+button('Review','reviewTimer('+i+',this)')+'<small role=status></small>')+
 button('Cancel','cancelTimer('+i+')')+'</section>'
}
function editTimer(i){
 if(locked)return
 const t=turns[i],duration=timerLabel(t.timerSeconds)
 t.timerSeconds=0;t.content='Edit the duration and review it again.'
 updateChat()
 const field=$('#history article:nth-child('+(i+1)+') .timerCard input')
 if(field){field.value=duration;field.focus()}
}
function reviewTimer(i,b){
 if(locked)return
 const n=timerDuration(b.parentElement.querySelector('input').value)
 if(!n){b.parentElement.querySelector('small').textContent='Use 1 second to 24 hours, including units.';return}
 turns[i].timerSeconds=n;turns[i].content='Set a timer for '+timerLabel(n)+'? Finish in Android Clock.'
 updateChat()
}
function cancelTimer(i){
 if(locked)return
 delete turns[i].timerSeconds
 turns[i].content='Draft dismissed. Manage running timers in Clock.'
 updateChat()
}
function phoneTools(){
 return '<section class=metaPanel><strong>Phone and smart home</strong><small>Android · Install DS Phone first. Choose a device and finish in its app. DS cannot verify device state.</small><div>'+button('New alarm',"newPhoneAlarm()")+phoneLink('alarms','View alarms')+phoneLink('timers','View timers')+phoneLink('google','Google Home')+phoneLink('alexa','Alexa')+'</div></section>'
}
function newPhoneAlarm(){
 go('Chat')
 const field=$('#chatInput')
 if(!field.value.trim()){field.value='Set an alarm';askBrain()}
}
function phoneAlarmLink(r){
 if(!/^\d{4}-\d\d-\d\d$/.test(r.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))return ''
 const target=new Date(r.date+'T'+r.time)
 if(!(target>Date.now()))return 'Alarm time has passed.'
 return phoneLink('alarm/'+r.date+'/'+r.time.replace(':',''),'Open Android Clock')+'<small>Requires DS Phone. Clock supports the next occurrence only. Check the time in Clock.</small>'
}
async function instagramProfiles(){
 const panel=$('#igProfiles')
 if(!panel||locked)return
 panel.textContent='Checking Pages…'
 try{
  const {accounts,more}=await api('meta/accounts','POST',{})
  if(locked||!panel.isConnected)return
  panel.textContent=accounts.length?(more?'First 25 shared Pages':''):'No Pages shared. Use Connect Meta to share a linked Page.'
  for(const p of accounts){
   const row=document.createElement('section')
   const ig=p.instagram
   row.textContent=p.name+' · '+(ig?(ig.name?'@'+ig.name:ig.id):p.unknown?'Check Instagram permissions':'No professional profile visible')
   panel.append(row)
   if(!ig||!p.available)continue
   const b=document.createElement('button'),out=document.createElement('div')
   b.textContent='View inbox';b.type='button';row.append(b,out)
   b.onclick=async()=>{
    if(locked)return
    b.disabled=true;out.textContent='Reading inbox…'
    try{
     const {messages}=await api('meta/inbox','POST',{page:p.id,instagram:ig.id,channel:'Instagram'})
     if(locked||!out.isConnected)return
     out.textContent=messages.length?'Latest messages · Reply in CRM under Social inbox':'No recent conversations returned for this profile.'
     for(const m of messages){
      const line=document.createElement('p')
      line.textContent=(m.name||'Instagram')+' · '+m.text
      out.append(line)
     }
    }catch(e){out.textContent=e.message}
    finally{b.disabled=false}
   }
  }
 }catch(e){panel.textContent=e.message}
}
function connections(){
 return phoneTools()+lightPanel()+opsPanel()+'<p role=status data-setup>'+esc(setupSummary())+'</p>'+button('Recheck sign-in and setup','checkGoogle()')+'<p>Choose a service to see what DS can read. Google access expires separately. Nothing here goes to AI automatically.</p><label class=connectionChoice><input type=checkbox onchange="rememberPreviews(this.checked)" '+(sessionStorage.dsRememberPreviews?'checked':'')+'> Keep new read-only Google connections encrypted in this tab across auto-locks until Google access expires.</label>'+loginButtons()+
 '<section class=metaPanel><strong>Facebook, Instagram and Meta Ads</strong><details><summary>Instagram profiles</summary><p>Use Connect Meta to share each Facebook Page linked to a Business or Creator profile. Reconnecting replaces the current login, so include existing Pages too.</p><button type=button onclick="instagramProfiles()">Show Instagram profiles</button> <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Open personal Instagram ↗</a><small>Personal inboxes are available only in Instagram.</small><div id=igProfiles></div></details><details id=waSetup><summary>WhatsApp webhook setup</summary><p>Callback URL · https://assistant.deepusiva.com/api/whatsapp/webhook</p><button type=button onclick="copyWebhookToken(this)">Copy private verification token</button><p>Paste only into the WhatsApp webhook settings for DeepuSiva Connect and subscribe to messages.</p></details><button type=button onclick="openCRMHere()">Use CRM in this tab</button><button type=button onclick="openDSBusiness()">Open DS Business ↗</button><a href="/desk/">Use the integrated inbox</a>'+metaPreference(true)+'<div>'+button('Connect Meta','metaLogin(true)')+button('Connect Meta Ads','metaLogin(true,undefined,this,true)')+button('End Meta session' ,'metaLogin(false)')+'</div><small id=metaInfo role=status>Facebook and Instagram use Connect Meta. Ads has a separate login. WhatsApp uses the business number below.</small><button id=checkSocial onclick="checkSocial()">Check connections</button><div id=socialResults aria-live=polite></div></section>'+
 '<details class=serviceHelp><summary>Set up a provider</summary><p>Google · In <a target="_blank" rel="noreferrer" href="https://console.cloud.google.com/apis/dashboard?project=ds-assistant-e0cda">Google Cloud</a>, enable Gmail, Calendar, People and Drive APIs as needed. Add https://assistant.deepusiva.com as a JavaScript origin on the web OAuth client. If the app is in testing, add each email as a test user.</p><p>In Cloudflare Pages → ds-assistant-web → Settings → Variables and Secrets, add production secrets, then redeploy. Keep tokens out of chat.</p><p>Notion · Create an internal read integration, share selected pages with it and set NOTION_TOKEN.</p><p>Facebook and Instagram · Set META_APP_SECRET for business login. Select one Page linked to a professional Instagram account. Ad reports require ads_read.</p><p>WhatsApp Business Platform · Set WHATSAPP_TOKEN and WHATSAPP_PHONE_ID for the registered phone. Only the business profile is retrieved.</p></details><input type=search class=serviceSearch placeholder="Find a connection" aria-label="Find a connection" oninput="filterServices(this.value)"><section id=serviceGrid>'+Object.entries(services).map(([name,[type,info]])=>{
  const g=grants.get(name)
  const active=g?.until>Date.now()
  const action=type==='server'?'Check access':type.includes('.')?(active?'Refresh':'Connect'):'Open'
  return '<article><div class=serviceMark>'+name.slice(0,2)+'</div><div><b>'+name+'</b><small>'+info+'</small>'+(active?'<small>'+esc(g.email)+'</small>':'')+'</div>'+button(action,"useService('"+name+"')")+(active?button('Disconnect',"disconnectPreview('"+name+"');render()"):'')+'<div role=status id="result'+name+'"></div></article>'
 }).join('')+'</section><p>Disconnect clears this tab’s access. <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">Manage Google permissions</a></p>'
}
async function googleRead(token,url){
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token},credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
 if(!r.ok){
  const detail=(await r.json().catch(()=>null))?.error
  const code=detail?.errors?.[0]?.reason||detail?.status||''
  throw Object.assign(Error('Google HTTP '+r.status+' '+code+' · '+(r.status===401?'Access expired. Connect again.':r.status===403?'Check API activation and account permissions.':'Retry the connection.')),{status:r.status})
 }
 return r.json()
}
async function googleRows(name,token){
 const read=url=>googleRead(token,url)
 if(name==='Gmail'){
  const base='https://gmail.googleapis.com/gmail/v1/users/me/messages'
  const list=await read(base+'?labelIds=INBOX&maxResults=5')
  return Promise.all((list.messages||[]).map(async m=>{
   const mail=await read(base+'/'+encodeURIComponent(m.id)+'?format=metadata&metadataHeaders=Subject&metadataHeaders=From')
   const head=k=>mail.payload?.headers?.find(h=>h.name.toLowerCase()===k)?.value||''
   return {sender:head('from'),text:[head('subject'),mail.snippet].filter(Boolean).join(' · ')}
  }))
 }
 if(name==='Calendar'){
  const list=await read('https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&fields=items(start,summary)&maxResults=8&timeMin='+encodeURIComponent(new Date().toISOString()))
  return (list.items||[]).map(x=>(x.start.date||new Date(x.start.dateTime).toLocaleString())+' · '+(x.summary||'Busy'))
 }
 if(name==='Contacts'){
  const list=await read('https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses&pageSize=20')
  return (list.connections||[]).map(x=>[x.names?.[0]?.displayName,x.emailAddresses?.[0]?.value].filter(Boolean).join(' · ')).filter(Boolean)
 }
 const mime={Docs:'document',Sheets:'spreadsheet',Forms:'form'}[name]
 const q='trashed=false'+(mime?" and mimeType='application/vnd.google-apps."+mime+"'":'')
 return (await read('https://www.googleapis.com/drive/v3/files?fields=files(name)&pageSize=10&orderBy=modifiedTime%20desc&q='+encodeURIComponent(q))).files.map(f=>f.name)
}
function connectGoogle(name,out,onReady){
 consentWindow?.close()
 const id=crypto.randomUUID()
 const popup=consentWindow=window.open('/authorize.html#'+name+'/'+id,'DSConnect','popup,width=520,height=640')
 if(!popup){out.textContent='Allow pop-ups for DS and retry.';return}
 out.textContent='Choose an account in the Google window.'
 const clear=()=>{clearTimeout(timer);clearInterval(watch);window.removeEventListener('message',receive)}
 const receive=async e=>{
  if(e.origin!==location.origin||e.source!==popup||e.data?.id!==id||!out.isConnected||locked)return
  clear()
  const {token,seconds}=e.data
  try{
   const user=await googleRead(token,'https://www.googleapis.com/oauth2/v2/userinfo')
   if(!out.isConnected||locked)return
   const grant={token,email:user.email,until:Date.now()+Math.min(+seconds||300,3600)*1000}
   installPreview(name,grant)
   if(!onReady)savePreview(name,grant).catch(()=>rememberPreviews(false))
   if(onReady)return onReady(grant)
   render();useService(name)
  }catch(err){out.textContent=err.message}
 }
 const watch=setInterval(()=>{
  if(!out.isConnected||locked||popup.closed){
   clear()
   if(out.isConnected&&!locked)out.textContent='Connection window closed. Try Connect again.'
  }
 },1000)
 const timer=setTimeout(()=>{clear();if(out.isConnected&&!locked)out.textContent='Google authorization timed out. Connect again.'},180000)
 window.addEventListener('message',receive)
}
async function useService(name){
 const out=$('#result'+name),type=services[name][0]
 if(locked||!out)return
 if(tabs.includes(type))return go(type)
 if(!googleOK){out.textContent='Sign in with your DS owner account first.';return}
 const g=grants.get(name)
 if(type!=='server'&&!(g?.until>Date.now()))return connectGoogle(name,out)
 out.textContent='Checking…'
 try{
  const result=type==='server'?await api('services/'+name):null
  const rows=result?result.rows:await googleRows(name,g.token)
  if(locked||!out.isConnected)return
  out.textContent=result?.account||''
  if(!rows.length&&!result?.account?.startsWith('Multiple Pages'))out.textContent+=['Facebook','Instagram'].includes(name)?' · Meta returned no recent conversations for this Page.':'Connected · No matching items'
  if(['Facebook','Instagram','MetaAds'].includes(name))out.insertAdjacentHTML('beforeend','<div><a href="/desk/">View accounts in DS Business</a></div>')
  for(const entry of rows){
   const row=typeof entry==='string'?entry:[entry.sender,entry.text].filter(Boolean).join(' · ')
   if(name==='Gmail'){
    const review=document.createElement('button')
    review.textContent='Review in Inbox'
    review.onclick=()=>{
     go('Inbox')
     $('#inBody').closest('details').open=true
     $('#inChannel').value='Email'
     $('#inSender').value=entry.sender
     $('#inBody').value=entry.text
     $('#inBody').focus()
    }
    out.append(review)
   }
   const p=document.createElement('p');p.textContent=row;if(name==='Gmail')out.lastChild.before(p);else out.append(p)
   const task=document.createElement('button')
   task.textContent='Review as task'
   task.onclick=()=>{go('Tasks');const f=$('form[data-kind=Task] [name=title]');if(f){f.value=row;f.focus()}}
   out.append(task)
  }
 }catch(err){
  metric('error','connection',err.status)
  if(type!=='server'&&err.status===401&&grants.get(name)===g){
   disconnectPreview(name);render();$('#result'+name).textContent=err.message;return
  }
  out.textContent=err.message
  if(name==='MetaAds'&&err.message.includes('Ad account list')){
   out.innerHTML='Meta denied or could not load the account list. <a href="/desk/#ads">Check permissions in DS Business</a><details><summary>Technical details</summary>'+esc(err.message)+'</details>'
  }
  if(err.status===403&&['Facebook','Instagram','MetaAds'].includes(name)){
   const missing=err.message.includes('No saved Meta access')
   out.innerHTML='<div class=metaPrompt><strong>'+esc(missing?'Connect Meta to use '+name:err.message.split(' · ').slice(2).join(' · ')||err.message)+'</strong>'+metaPreference()+'<div><button type=button>Connect Meta</button></div><small role=status></small><details><summary>Technical details</summary>'+esc(err.message)+'</details></div>'
   const login=out.querySelector('button')
   if(name==='MetaAds')login.textContent='Connect Meta Ads'
   login.onclick=()=>metaLogin(true,out.querySelector('small'),login,name==='MetaAds')
  }
 }
}

function chatTool(label,path,action){
 return '<button type="button" class="chatTool" title="'+label+'" aria-label="'+label+'" onclick="'+action+'"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg><span>'+label+'</span></button>'
}
const savedQuestions={
 business:'Check my business and tell me what needs my attention.',
 follow:'Which customers need a follow-up?',
 overdue:'Show overdue follow-ups',
 domains:'Which domains are expiring soon?',
 expenses:'How much did I spend this month?',
 previous:'How much did I spend last month?',
 day:'What do I need to do today?',
 next:'What do I need to do tomorrow?'
}
function askSaved(topic){
 const input=$('#chatInput')
 if(!input||locked||chatBusy||!Object.hasOwn(savedQuestions,topic))return
 if(input.value.trim()){
  input.focus()
  $('#voiceReview').textContent='Send or clear your draft before checking saved records.'
  return
 }
 if(typeof voiceMode!=='undefined'&&voiceMode.session&&conversationLive()&&!voiceMode.session.paused){
  listener?.abort()
  stopSpeaking()
  Object.assign(voiceMode.session,{pending:true,retried:false,notice:'',next:0})
 }
 input.value=savedQuestions[topic]
 askBrain()
}
function chooseFollowUp(n){
 const field=$('#chatInput')
 if(locked||chatBusy||!field||!turns.at(-1)?.followChoices?.[n-1])return
 if(field.value.trim()){
  $('#voiceReview').textContent='Send or clear your draft first.'
  return
 }
 field.value='Remind me about #'+n
 askBrain()
}
function insightTools(topic,choices){
 const ask=(label,key)=>button(label,"askSaved('"+key+"')")
 let buttons=''
 if(topic==='business')buttons=ask('Follow-ups','follow')+ask('Renewals','domains')+ask('Spending','expenses')+ask('My day','day')
 if(topic==='day')buttons=ask('Tomorrow','next')+button('Open Tasks',"go('Tasks')")
 if(topic==='follow')buttons=ask('Overdue only','overdue')+ask('All follow-ups','follow')
 if(topic==='domains')buttons=button('Open Domains',"go('Domains')")
 if(topic==='expenses')buttons=ask('Last month','previous')+button('Open Expenses',"go('Expenses')")
 const reminders=topic==='follow'&&Array.isArray(choices)?choices.slice(0,8).map((item,i)=>
  button((item.scheduled?'Move':'Remind me about')+' #'+(i+1),'chooseFollowUp('+(i+1)+')')).join(''):''
 return (reminders?'<div class="insightTools">'+reminders+'</div><small>Try “Remind me about the first one tomorrow at 10 AM.”</small><br>':'')+
  '<small>From saved DS records</small><div class="insightTools">'+buttons+'</div>'
}
function simpleChat(){
 const last=turns.at(-1)
 const talkStatus=typeof voiceMode!=='undefined'&&voiceMode.session?conversationPanel():''
 const context='<label class=includeReply><input type=checkbox id=includeReply onchange="keepContext=this.checked" '+(keepContext?'checked':'')+'> Include chat and records · Preview first</label>'
 const history=turns.map((t,i)=>'<article class="'+t.role+'"><b>'+(t.role==='user'?'You':'DS')+'</b><p>'+esc(t.content)+'</p><div class="messageTools">'+button('Copy','chatMessageTool('+i+',this,true)')+(t.role==='assistant'?button('Read aloud','speak(turns['+i+'].content)'):'')+(t.role==='user'?button('Edit','chatMessageTool('+i+',this)'):i&&turns[i-1].role==='user'&&!t.action&&!t.business?button('Retry draft','chatMessageTool('+(i-1)+',this)'):'')+'</div>'+(t.insight&&t===last?insightTools(t.insight,t.followChoices):'')+timerCard(t,i)+(t.lightRequest?lightPanel(t.lightRequest):'')+(t.phoneTools?phoneTools():'')+(t.socialCheck?button('Check connections','openSocialChecks()'):'')+(t.work&&i<turns.length-1?button('Continue here','resumeWork('+i+')'):'')+(t.business?businessCard(t,i):t.action?'<div data-action="'+i+'">'+actionCard(t,i)+'</div>':t.reviewTask?button('Review task','reviewChatTask('+(i-1)+')'):t.savedTask?taskControls(t,i):'')+'</article>').join('')
 const welcome=(talkStatus?`<div class="intro talkIntro"><h2>What’s on your mind?</h2>
 <p>Speak after the chime or tap a question.</p>
 <div class=talkPrompts>
 <button onclick="askSaved('day')">What’s on my schedule today?</button>
 <button onclick="askSaved('follow')">Who needs a follow-up?</button>
 <button onclick="askSaved('domains')">Which domains are expiring soon?</button>
 </div></div>`:'')+`<div class=intro><h2>What can I help with?</h2>
 <div class=startGrid>
 <button onclick="go('Today')"><b>My day</b><small>Tasks and routines</small></button>
 <button onclick="reviewChatTask()"><b>Add a task</b><small>Set a date and time</small></button>
 <button onclick="go('Expenses')"><b>Spending</b><small>Review expenses</small></button>
 <button onclick="go('Connections')"><b>Connect an app</b><small>Google, Meta and more</small></button>
 </div></div>`
 return '<section class=chatDesk>'+threadMenu()+'<div id=history role=log aria-live=polite>'+(history||welcome)+'</div>'+context+
 '<section class=compose><p id=voiceReview role=status></p><textarea id=chatInput rows=2 maxlength=850 aria-label="Message DS" placeholder="Ask a question or tell me what to do" onkeydown="chatKey(event)"></textarea><div class=composeBar><select aria-label="AI provider" onchange="pickAI(this.value)"><option>Gemini</option><option '+(provider==='Groq'?'selected':'')+'>Groq</option></select>'+(typeof voiceMode!=='undefined'?voiceDot():'')+(typeof voiceMode!=='undefined'?chatTool('Stop speaking','M4 9h4l5-4v14l-5-4H4zM17 10l5 5m0-5-5 5','skipSpeech()')+'<small>'+esc(voiceMode.source)+'</small>':'')+chatTool('Record voice','M9 5a3 3 0 016 0v7a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4','captureClip()')+chatTool('Send','M3 3l18 9-18 9 3-9zM6 12h14','askBrain()')+'</div>'+talkStatus+'<div id=clipBar role=status></div></section>'+
 '<div class=chatOptions><details><summary>Voice and account</summary><small>Wake detection stays local. Hey DS sends one clip including up to 2 seconds before detection to Groq. Hands-free waits for the chime. Questions go to your selected AI. Browser fallback may use online recognition. Nearby voices can approve a card after readback.</small>'+loginButtons()+'<p>Record up to 30 seconds. Listen first, then approve Groq transcription. Browser fallback may use online recognition.</p><input type=hidden id=speechLang value=en><small>Voice language · English</small>'+button('Choose microphone','chooseMic()')+'<span id=micChoice></span>'+button('Test microphone','captureClip(true)')+'<label><input type=checkbox style="width:auto" onchange="setRead(this.checked)" '+(autoRead?'checked':'')+'> Read replies aloud</label>'+button('Read last reply','readLast()')+button('Clear chat','clearBrain()')+'</details><small>Tap Talk for voice chat · Voice clips go to Groq.</small></div></section>'
}
function fillQuestion(s){
 const field=$('#chatInput')
 if(!field.value.trim())field.value=s
 field.focus()
}
function socialQuestion(text){
 if(/\b(?:instagram|insta)\b/i.test(text)&&/\b(?:second|another|other|multiple)\b/i.test(text)&&/\b(?:connect|handle|manage|profile|account)\b/i.test(text))return 'Open Connections and choose Instagram profiles. Share all linked Facebook Pages through Connect Meta to see your Business or Creator profiles.'
 if(/^(?:please )?(?:open|connect|check) (?:my )?(?:face ?book|instagram|whats ?app|meta ?ads)[.!?]*$/i.test(text))return ''
 const q=text.toLowerCase().replace(/face book/g,'facebook').replace(/whats? app/g,'whatsapp').replace(/\s+/g,' ')
 if(!/\b(facebook|fb|instagram|insta|whatsapp|meta)\b/.test(q))return ''
 if(!/\b(can|could|do|are|is|check|why|connect|connected|connection|handle|handel|manage|access)\b/.test(q)||/\b(send|publish|draft|schedule|create|delete|pause|activate)\b/.test(q))return ''
 if(!/\b(account[s]?|connect(?:ed|ing|ion[s]?)?|access|handle|handel|manage|link(?:ed)?|permission[s]?|working|inbox)\b/.test(q))return ''
 if(/\bpersonal\b/.test(q)&&/\b(instagram|insta)\b/.test(q))return 'Meta only gives DS inbox access for linked Business and Creator profiles. Open your personal account in Instagram.'
 const parts=[]
 if(/\b(facebook|fb|instagram|insta)\b/.test(q)||(/\bmeta\b/.test(q)&&!/\bads?\b/.test(q)))parts.push('Facebook Page and professional Instagram inboxes')
 if(q.includes('whatsapp'))parts.push('WhatsApp Business messages')
 if(q.includes('meta')||/\bads?\b/.test(q))parts.push('Meta Ads')
 return 'I can help with '+parts.join(' and ')+' in DS Business. '+(googleOK?'Choose Check connections below to verify access on this device.':'Sign in to DS in Connections to check access.')+' Replies and ad changes need your approval.'
}
function openSocialChecks(){
 go('Connections')
 $('#checkSocial')?.scrollIntoView({block:'center'})
 return checkSocial()
}
async function checkSocial(){
 const out=$('#socialResults')
 if(!out||locked)return
 if(!googleOK){out.textContent='Sign in to DS first, then check again.';return}
 out.replaceChildren()
 const summary=document.createElement('strong')
 out.append(summary)
 const inbox=v=>v.account?.startsWith('Multiple Pages')?['Choose a Page',v.account,'crm']:
  v.account&&Array.isArray(v.rows)?['Inbox accessible',v.account+' · '+v.rows.length+' recent conversations']:null
 const checks=[
  ['Facebook','services/Facebook',inbox],
  ['Instagram','services/Instagram',inbox],
  ['Meta Ads','services/MetaAds',v=>{
   if(!Array.isArray(v.rows)||!v.rows.length)return null
   const reports=v.rows.map(x=>/ · (Insights · |Missing account ID)/.test(x)?x:
    / · (No activity reported|.* clicks · .* impressions)/.test(x)?x.split(' · ')[0]+' · Report accessible':null)
   if(reports.includes(null))return null
   const n=reports.filter(x=>x.endsWith(' · Report accessible')).length
   return [n===reports.length?'Reporting accessible':n?'Partial access':'Reporting blocked',reports.join('\n'),n===reports.length?null:'ads']
  }],
  ['WhatsApp phone','services/WhatsApp',v=>v.rows?.[0]?['Phone verified',v.rows[0]]:null],
  ['WhatsApp webhook','meta/subscription',v=>v.state==='Subscribed'?['Subscribed','Meta has registered the callback. Check the inbox for delivery.']:
    [v.state||'Unverified',v.state==='Messages disabled'?'Subscribe to messages in Meta.':v.state==='Different callback'?'Meta sends events elsewhere. Check before changing the callback.':'Verify the callback and messages subscription in Meta.','setup']],
  ['WhatsApp inbox','leads',v=>{
   if(!Array.isArray(v.leads))return null
   const last=v.leads.reduce((n,x)=>Number.isFinite(x.at)?Math.max(n,x.at):n,0)
   const mode=v.test?'Test number':'Live mode'
   return v.leads.length?['Messages received',mode+' · '+v.leads.length+' received'+(last?' · Latest '+new Date(last).toLocaleString():'')]:
    ['Delivery unverified',mode+' · No incoming messages recorded. Send a new message from another phone, then retry.','retry']
  }]
 ]
 function action(row,label,fn){
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.onclick=()=>fn(b);row.append(b)
 }
 await Promise.all(checks.map(async ([label,path,describe])=>{
  const row=document.createElement('section')
  out.append(row)
  async function run(){
   if(locked||!row.isConnected)return
   row.dataset.state='pending'
   row.replaceChildren()
   const title=document.createElement('b'),detail=document.createElement('p')
   title.textContent=label;detail.textContent='Checking…';row.append(title,detail)
   summary.textContent='Checking connections…'
   let result
   try{
    const v=await (path==='meta/subscription'?api(path,'POST',{}):api(path))
    result=describe(v)
   }catch(e){
    const ads=path==='services/MetaAds'
    const login=e.status===403&&['Facebook','Instagram','Meta Ads'].includes(label)
    result=e.status===401?['Sign in required','Sign in to DS again.','signin']:
     [login?'Access required':'Check failed',e.message,login?(ads?'ads':'meta'):'retry']
   }
   if(locked||!row.isConnected)return
   const [state,text,next]=result||['Unverified','Unexpected response. Try again.','retry']
   row.dataset.state=next?'attention':'ok'
   title.textContent=label+' · '+state
   detail.textContent=text
   if(next==='meta'||next==='ads')action(row,next==='ads'?'Connect Meta Ads':'Connect Meta',b=>metaLogin(true,detail,b,next==='ads'))
   if(next==='signin')action(row,'Go to sign-in',()=>document.querySelector('[data-google]')?.scrollIntoView({block:'center'}))
   if(next==='crm')action(row,'Open CRM',()=>openCRMHere())
   if(next==='setup')action(row,'Webhook setup',()=>{
    const setup=document.querySelector('#waSetup')
    setup.open=true;setup.scrollIntoView({block:'center'})
   })
   if(next)action(row,'Retry',run)
   if(!out.querySelector('[data-state=pending]')){
    const count=out.querySelectorAll('[data-state=attention]').length
    summary.textContent=(count?count+' of '+checks.length+' checks need attention':'All checks passed')+' · '+new Date().toLocaleTimeString()
   }
  }
  await run()
 }))
}
function requestService(text){
 const q=text.toLowerCase().replace(/[.!?]+$/,'').replace(/^(?:please )?(?:open|show|check|read|connect|list)(?: me)? (?:my )?(?:google )?/,'')
 const name=Object.keys(services).find(k=>k.toLowerCase()===q)||({emails:'Gmail',email:'Gmail','gmail inbox':'Gmail','calendar events':'Calendar','whats app':'WhatsApp','face book':'Facebook','meta ads':'MetaAds',documents:'Docs',spreadsheets:'Sheets'})[q]
 if(typeof name!=='string'||!Object.hasOwn(services,name))return false
 go('Connections')
 const article=$('#result'+name).closest('article')
 article.scrollIntoView({block:'center'})
 article.classList.add('highlight')
 if(grants.get(name)?.until>Date.now()||['Facebook','Instagram','WhatsApp','MetaAds'].includes(name))useService(name)
 return true
}

function filterServices(value){
 for(const el of document.querySelectorAll('#serviceGrid article')){
  const matches=el.querySelector('b').textContent.toLowerCase().includes(value.trim().toLowerCase())
  el.style.display=matches?'':'none'
 }
}

async function metaLogin(connect,info=document.getElementById('metaInfo'),trigger,adsOnly=false){
 const remember=!!$('#rememberMeta')?.checked
 if(trigger)trigger.disabled=true
 const tab=connect&&window.crmLinked?.()?window.open('about:blank','_blank'):null
 if(tab)tab.opener=null
 info.textContent=connect?'Opening Meta…':'Ending session…'
 try{
  const result=await api('meta/'+(connect?'start':'disconnect'),'POST',{remember,adsOnly})
  if(connect){
   localStorage.dsRememberMeta=remember?'yes':'no'
   if(tab&&!tab.closed){
    tab.location.replace(result.url)
    info.textContent='Finish in the Meta tab, then return here and choose Check connections.'
   }else location.assign(result.url)
  }
  else {$('#socialResults')?.replaceChildren();$('#igProfiles')?.replaceChildren();document.querySelectorAll('#serviceGrid [id]').forEach(el=>{if(/^result(Instagram|Facebook|MetaAds)$/.test(el.id))el.textContent=''})
   localStorage.removeItem('dsRememberMeta');syncMetaChoice(false);info.textContent='Meta login session ended.'}
 }catch(e){tab?.close();info.textContent=e.message;if(trigger)trigger.disabled=false}
}

// Only explicit draft commands can leave voice Q&A. Writes require a click.
async function startHandsFree(repeat=false){
 const session=repeat&&typeof voiceMode!=='undefined'&&voiceMode.session
 if(session&&(!conversationLive()||session.paused||listener))return
 if(!repeat&&typeof voiceMode!=='undefined'){
  stopSpeaking()
  if(listener?.tapNow)return listener.tapNow()
 }
 if(locked||document.hidden||page!=='Chat'||chatBusy)return
 const bar=$('#clipBar'),field=$('#chatInput'),lang='en',ai=provider
 if(!googleOK){bar.textContent='Sign in under Voice and account first.';return}
 if(field.value.trim()){bar.textContent='Send or clear your draft first.';return}
 const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(m=>window.MediaRecorder?.isTypeSupported(m))
 if(!mime||!window.AudioContext||!navigator.mediaDevices?.getUserMedia){if(repeat)disableMode();bar.textContent='Try Chrome or Edge with microphone access.';return}
 if(!repeat)stopAudio()
 let wakeModel,delayed,ctx,stream,node,rec,decoder,source,timer,tick,watch,phase='loading',noise=.003,utterance
 const cancel=new AbortController()
 const active=()=>listener===mic&&!locked&&!document.hidden&&page==='Chat'&&bar.isConnected
 const mic=listener={clip:true,get idleWake(){return repeat&&phase==='ready'&&!voiceMode.playing&&!voiceMode.ticket},abort(){
  if(listener!==mic)return
  listener=null;phase='off';cancel.abort();clearTimeout(timer);clearInterval(tick);clearInterval(watch)
  if(rec?.state==='recording')rec.stop()
  stream?.getTracks().forEach(t=>t.stop())
  delayed?.stream.getTracks().forEach(t=>t.stop());node?.disconnect();source?.disconnect();decoder?.remove();ctx?.close()
  if(!repeat)window.speechSynthesis?.cancel()
  field.disabled=false;delete bar.dataset.phase;bar.textContent='Hey DS stopped.'
 }}
 function end(message,retry=false){
  if(listener!==mic)return
  mic.abort();delete bar.dataset.phase;bar.textContent=message
  if(retry&&repeat&&typeof retryListening==='function')retryListening(message)
 }
 function lostInput(message,retry=true){
  if(!active())return
  const recording=phase==='record'
  end(message)
  if(session&&session===voiceMode.session)microphoneFault(message,retry,recording)
  else if(repeat)disableMode()
 }
 const status=document.createElement('span'),meter=document.createElement('meter')
 meter.max=1;meter.setAttribute('aria-label','Microphone level')
 function control(label,fn){
  const b=document.createElement('button');b.textContent=label;b.type='button';b.onclick=fn;bar.append(b);return b
 }
 bar.style.color='inherit';bar.style.margin='10px 0';bar.replaceChildren(status,meter)
 const tap=control('Speak now',wake)
 control('Stop listening',()=>repeat?toggleMode():mic.abort())
 field.disabled=true
 function set(next,text){phase=next;bar.dataset.phase=next;status.textContent=text+' ';tap.disabled=next!=='ready'}
 function arm(){
  if(!active())return
  decoder?.remove()
  decoder=new wakeModel.KaldiRecognizer(ctx.sampleRate,JSON.stringify(['hey d s','hey dee ess','hey dee es','okay d s','[unk]']))
  const current=decoder
  const trigger=phrase=>{
   if(decoder!==current)return
   if(/^(hey|okay) (d s|dee ess|dee es)(?:\s|$)/.test(phrase?.trim()))wake(true)
  }
  decoder.on('partialresult',e=>trigger(e.result?.partial))
  decoder.on('result',e=>trigger(e.result?.text))
  mic.tapNow=()=>wake(false)
  if(repeat){
   mic.choices=ticket=>{
    if(!active()||phase!=='ready'||ticket!==voiceMode.ticket||performance.now()>ticket.until)return
    decoder.remove()
    const quick=decoder=new wakeModel.KaldiRecognizer(ctx.sampleRate)
    quick.on('result',e=>{
     if(!active()||decoder!==quick)return
     const words=e.result?.text?.trim()
     if(!words)return
     spokenChoice(words,ticket)
     if(active())arm()
    })
    set('ready',ticket.timeOnly?'Say a time with AM or PM…':'Say Confirm, Yes, Edit or Cancel…')
    setTimeout(()=>{if(active()&&decoder===quick){voiceMode.ticket=null;arm()}},Math.max(0,ticket.until-performance.now()))
   }
  }
  stream.getAudioTracks()[0].enabled=true
  set('ready','Listening for Hey DS… '+(repeat?'Wait for the chime.':'Say “Hey DS, how are you?” in one go.'))
  if(repeat&&voiceMode.ticket&&voiceMode.ticket.until>performance.now())queueMicrotask(()=>mic.choices(voiceMode.ticket))
 }
 function add(role,content){
  turns.push({role,content,...(role==='assistant'?{source:ai}:{})})
  if(!locked&&typeof persist==='function')persist()
  const history=$('#history'),row=document.createElement('article'),title=document.createElement('b'),p=document.createElement('p')
  history.querySelector('.intro')?.remove()
  row.className=role;title.textContent=role==='user'?'You':'DS';p.textContent=content
  row.append(title,p);history.append(row);history.scrollTop=history.scrollHeight
 }
 async function request(path,body,headers){
  const r=await fetch('/api/'+path,{method:'POST',headers:{'X-DS':'1',...headers},body,signal:cancel.signal,cache:'no-store',redirect:'error'})
  if(path==='chat'&&r.ok&&r.headers?.get('content-type')?.includes('application/x-ndjson')){
   try{return await readReply(r,text=>{if(active())showPartial(text)})}
   finally{$('#history [data-partial]')?.remove()}
  }
  if(path==='speech'&&[429,502,503,504].includes(r.status))throw Object.assign(Error('Transcription unavailable'),{fallback:true})
  const data=await r.json()
  if(!r.ok)throw Error(data.error||'Voice request failed.')
  return data
 }
 async function answer(blob){
  if(!active())return
  timer=setTimeout(()=>end('Voice request timed out. Please repeat.',true),45000)
  set('thinking','Microphone off · Transcribing…')
  try{
   const raw=(await request('speech',blob,{'X-DS-Language':lang,...(typeof speechHeaders==='function'?speechHeaders():{})})).text?.trim()||''
   const text=cleanVoiceGreeting(raw).replace(/^(?:hey|hi|okay|ok)[, ]+(?:d[. ]*s|dee (?:ess|es))\b[,.!? ]*/i,'').trim()
   if(!active())return
   if(!text||/^eds[, .]+[a-z]+[.!?]?$/i.test(text)||/^[a-z]\s+\d+\s+[a-z]\s+\w+[.?!]?$/i.test(text)){
    const retry='I didn’t catch that. Please repeat your question.'
    if(typeof sayDS==='function'){end(retry,true);if(autoRead&&!voiceMode.session)sayDS(retry);return}
    if(autoRead&&window.speechSynthesis){
     set('reply',retry)
     const prompt=new SpeechSynthesisUtterance(retry);prompt.lang='en-IN'
     prompt.onend=prompt.onerror=()=>end(retry+' ')
     speechSynthesis.speak(prompt)
    }else end(retry+' ')
    return
   }
   if(typeof voiceMode!=='undefined'){
    voiceMode.source='Groq'
    end('Groq · Thinking…')
    field.value=text
    return submitSpoken(text)
   }
   if((typeof businessCommand==='function'&&/\b(post|publish|share|daily business report|weekly business report)\b/i.test(text))||explicitDraft(text)){
    end('Review the details below.')
    field.value=text
    return askBrain(true)
   }
   add('user',text);set('thinking','Thinking…')
   const reply=(await request('chat',JSON.stringify({provider:ai,stream:true,message:"Spoken question. Answer briefly in English only. If unclear, ask for clarification without guessing. "+text}),{'Content-Type':'application/json'})).answer?.trim()
   if(!active())return
   if(!reply)throw Error('No reply received.')
   clearTimeout(timer);add('assistant',reply)
   if(!autoRead||reply.length>320)return end('Reply ready.')
   if(!window.speechSynthesis)return end('Speech playback unavailable. ')
   set('reply','Reading aloud…')
   utterance=new SpeechSynthesisUtterance(reply)
   utterance.lang='en-IN'
   const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang===utterance.lang)
   if(voice)utterance.voice=voice
   utterance.onend=()=>end('Microphone off. Tap Hey DS for another question.')
   utterance.onerror=()=>end('Playback unavailable. ')
   speechSynthesis.speak(utterance)
  }catch(e){
   if(!active())return
   if((e.fallback||e instanceof TypeError)&&typeof nativeRepeat==='function'){end('Browser fallback');return nativeRepeat()}
   if(/No clear speech|No audio detected/.test(e.message))return end('Please repeat.',true)
   end(e.message)
   if(session)pauseConversation(e.message)
  }
 }
 function wake(automatic=false){
  if(!active()||phase!=='ready')return
  if(typeof voiceMode!=='undefined'&&voiceMode.session){
   if(!conversationLive())return disableMode()
   voiceMode.session.next=0
  }
  clearTimeout(timer)
  const buffered=automatic===true&&!repeat
  if(typeof stopSpeaking==='function'){stopSpeaking();chime(ctx)}
  decoder.remove();decoder=null
   try{
    set('record',(mic.voice!=null?'Silero · ':'')+'Listening… Pause when finished.')
    const chunks=[],start=performance.now(),levels=[]
    let heard=0,last=start,peak=0
    rec=new MediaRecorder(buffered?delayed.stream:stream,{mimeType:mime})
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    rec.onerror=()=>lostInput('Microphone recording failed.')
    rec.onstop=()=>{
     clearTimeout(timer)
     clearInterval(tick)
     stream.getTracks().forEach(t=>t.stop())
     delayed.stream.getTracks().forEach(t=>t.stop())
     if(!active())return
     node.disconnect();source.disconnect()
     if(ctx.state==='running')ctx.suspend().catch(()=>{})
     if(repeat&&voiceMode.session&&!conversationLive())return disableMode()
     if(!buffered&&heard<3)return end('No speech detected.',true)
     answer(new Blob(chunks,{type:mime}))
    }
    function finish(silence=false){
     if(phase!=='record')return
     clearInterval(tick)
     set('finish','Microphone off · finishing clip…')
     stream.getTracks().forEach(t=>t.stop())
     if(buffered){
      // Let the audio already in the delay line reach the recorder.
      timer=setTimeout(()=>{if(active()&&rec.state==='recording')rec.stop()},silence===true?1000:2050)
     }else{
      timer=setTimeout(()=>end('Recorder stalled. Please repeat.',true),5000)
      if(rec.state==='recording')rec.stop()
     }
    }
    tap.disabled=false;tap.textContent='Answer now';tap.onclick=finish;mic.finishNow=finish
    rec.start()
    tick=setInterval(()=>{
     const now=performance.now()
     const level=mic.rms||0
     levels.push(level)
     if(levels.length>16)levels.shift()
     peak=Math.max(level,peak*.97)
     const floor=levels.length>=10?[...levels].sort((a,b)=>a-b)[2]:noise
     const threshold=Math.max(.006,floor*1.75,peak*.12)
     const fresh=mic.voice!=null&&now-mic.updated<400
     if(fresh ? mic.voice>=.4&&level>=Math.max(.001,noise*.75) : level>threshold){heard++;last=now}
     if((buffered||heard>=3)&&now-last>=1300)finish(true)
     else if(now-start>=30000||(!buffered&&heard<3&&now-start>=(repeat&&voiceMode.session?12000:4500)))finish()
    },50)
   }catch{lostInput('Could not record.')}

 }
 try{
  set('loading','Loading local wake model… About 40 MB on first use.')
  if(session)timer=setTimeout(()=>lostInput('Audio could not start.',false),8000)
  ctx=new AudioContext({sampleRate:16000});await ctx.resume()
  if(!active())return
  if(session){
   clearTimeout(timer)
   timer=setTimeout(()=>lostInput('Wake model unavailable.',false),125000)
  }
  if(!window.Vosk)await new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='/vosk.js';script.onload=resolve
   script.onerror=()=>reject(Error('Wake detection unavailable. Try Record voice.'));document.head.append(script)
  })
  if(!active())return
  const detector=localSpeechDetector(cancel.signal,probability=>{
   if(!active())return
   mic.voice=probability
   mic.updated=performance.now()
   bar.dataset.detector=probability===null?'volume':'silero'
  }).catch(()=>null)
  const model=await englishModel()
  if(!active())return
  if(session){
   clearTimeout(timer)
   timer=setTimeout(()=>lostInput('Microphone did not start.',false),16000)
  }
  if(ctx.state==='suspended')await ctx.resume()
  if(!active())return
  detector.then(feed=>{mic.feed=feed})
  set('loading','Allow microphone access…')
  stream=await navigator.mediaDevices.getUserMedia({audio:{...preferredMic(),channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
  if(!active()){stream.getTracks().forEach(t=>t.stop());return}
  clearTimeout(timer)
  const track=stream.getAudioTracks()[0]
  track.onended=()=>lostInput('Microphone disconnected.')
  wakeModel=model
  node=ctx.createScriptProcessor(2048,1,1)
  // A suspended audio graph may stop emitting frames without ending its
  // track. Measure delivery, not loudness, so a quiet room stays healthy.
  let lastFrame=performance.now()
  if(session)watch=setInterval(()=>{
   if(!active()||!['ready','record'].includes(phase))return
   if(performance.now()-lastFrame>=4000)lostInput('Microphone input stalled.')
  },500)
  node.onaudioprocess=e=>{
   if(!active())return
   if(!track.muted)lastFrame=performance.now()
   const data=e.inputBuffer.getChannelData(0)
   let sum=0
   for(const x of data)sum+=x*x
   if(phase==='ready'||phase==='record')mic.feed?.(data)
   mic.rms=Math.sqrt(sum/data.length);meter.value=Math.min(1,mic.rms*15)
   if(phase==='ready'){
    if((mic.voice||0)<.25)noise=.92*noise+.08*mic.rms
    decoder?.acceptWaveform(e.inputBuffer)
   }
  }
  source=ctx.createMediaStreamSource(stream);source.connect(node);node.connect(ctx.destination)
  // Keep a short local delay so recognition latency cannot clip the question.
  const delay=ctx.createDelay(3);delay.delayTime.value=2
  delayed=ctx.createMediaStreamDestination()
  source.connect(delay);delay.connect(delayed)
  if(!repeat)timer=setTimeout(()=>end('No wake phrase detected. Tap Hey DS and try Speak now.'),15000)
  arm()
 }catch(e){
  if(!active())return
  lostInput(e.name==='NotAllowedError'?'Allow microphone access in site settings.':e.message,false)
 }
}

// Silero v5 expects 32 ms at 16 kHz plus 4 ms of preceding audio.
async function localSpeechDetector(signal,report){
 const ort=await import('/silero/ort.wasm.min.mjs')
 ort.env.wasm.numThreads=1
 const session=await ort.InferenceSession.create('/silero/silero_vad_v5.onnx',{executionProviders:['wasm']})
 const sr=new ort.Tensor('int64',BigInt64Array.of(16000n),[])
 let state=new ort.Tensor('float32',new Float32Array(256),[2,1,128])
 const frame=new Float32Array(576)
 let busy=false,closed=false
 function close(){
  if(closed)return
  closed=true
  if(!busy)session.release()
 }
 if(signal.aborted){close();return}
 signal.addEventListener('abort',close,{once:true})
 return async samples=>{
  if(closed||busy)return
  busy=true
  const audio=samples.slice()
  try{
   let probability=0
   for(let i=0;i<audio.length&&!closed;i+=512){
    frame.set(audio.subarray(i,i+512),64)
    const out=await session.run({sr,state,input:new ort.Tensor('float32',frame,[1,576])})
    state=out.stateN
    probability=Math.max(probability,out.output.data[0])
    frame.copyWithin(0,512)
   }
   if(!closed)report(probability)
  }catch{close();report(null)}
  finally{busy=false;if(closed)session.release()}
 }
}

// Reuse the Tasks editor and its normal save path. Never turn model output into a record.
function reviewChatTask(index){
 if(locked||chatBusy)return
 const text=(index===undefined?$('#chatInput').value:turns[index]?.role==='user'?turns[index].content:'').trim()
 const normalized=normalizePlanDate(text)
 const when=readWhen(normalized)
 go('Tasks')
 const form=document.querySelector('form[data-kind="Task"]')
 form.elements.title.value=normalized.replace(/^(?:today|tomorrow)[, ]+/i,'').replace(/^i (?:want|need|have|plan) to /i,'').replace(/\s+(?:today|tomorrow)$/i,'').trim()
 form.elements.date.value=when.date||day
 form.elements.time.value=when.time||''
 form.elements.title.focus()
}

function taskControls(turn,index){
 const kind=turn.action?.record.kind
 if(['Memo','Note'].includes(kind))return button('View notes',"go('Notes')")
 let html=kind==='Event'?button('View Planner',"go('Planner')"):button('View tasks',"go('Tasks')")
 const task=data.find(x=>x.id===turn.taskId&&['Task','Domain','Rent','Request','Event'].includes(x.kind)&&!x.done)
 if(task&&kind!=='Event')html+=button('Edit reminder',"editWork('"+task.id+"')")
 if(!task?.time||turn.pendingTask)return html
 html+=button(task.calendarId?'Update Google Calendar':'Add to Google Calendar','calendarDraft('+index+',this)')
 if(window.Notification&&(Notification.permission!=='granted'||localStorage.dsAlerts!=='yes')){
  html+=button('Enable DS alerts','enableTaskAlerts()')
 }
 return html+'<small>DS alerts require an open, unlocked tab. Calendar reminders depend on your calendar settings.</small><p role=status></p>'
}
async function enableTaskAlerts(){
 if(await Notification.requestPermission()==='granted'&&!locked){
  localStorage.dsAlerts='yes';render();testReminder()
 }else alert('Allow notifications for DS in browser settings.')
}
function socialPlanner(){
 return '<section class=card><h2>Schedule a social post</h2><p>Facebook, Instagram, X and Reddit via Postiz. Choose one account per post.</p>'+
 button('Load connected accounts','loadChannels(this)')+
 '<p id=postStatus role=status></p><div id=postFields hidden><select aria-label="Social account" id=postChannel onchange="showPostFields()"></select><textarea id=postText placeholder="Write your post"></textarea><div id=redditFields><input id=postTitle placeholder="Reddit title"><input id=community placeholder="Subreddit without r/"></div><div id=imageFields><input id=mediaId placeholder="Postiz image ID"><input id=mediaUrl placeholder="Postiz image URL"></div><label>Local posting time<input type=datetime-local id=postDate></label>'+button('Review and schedule','scheduleSocial(this)')+'</div>'+
 socialRows()+'</section>'
}
async function loadChannels(btn){
 const out=$('#postStatus')
 btn.disabled=true
 try{
  const {channels}=await api('social','POST',{action:'channels'})
  if(locked||!btn.isConnected)return
  const select=$('#postChannel')
  select.replaceChildren()
  for(const c of channels){
   const option=new Option(c.identifier+' · '+c.name,c.id)
   option.dataset.type=c.identifier;select.add(option)
  }
  $('#postFields').hidden=!channels.length
  out.textContent=channels.length?'':'Connect channels in Postiz first.'
  showPostFields()
 }catch(e){out.textContent=e.message}finally{btn.disabled=false}
}
function showPostFields(){
 const type=$('#postChannel').selectedOptions[0]?.dataset.type||''
 $('#redditFields').hidden=type!=='reddit'
 $('#imageFields').hidden=!type.startsWith('instagram')
}
async function scheduleSocial(btn){
 const out=$('#postStatus'),account=$('#postChannel').selectedOptions[0],date=new Date($('#postDate').value)
 const text=$('#postText').value.trim()
 if(!text||!account||!(+date>Date.now()+60000)){out.textContent='Enter your post and choose a time over one minute ahead.';return}
 const post={action:'schedule',text,date:date.toISOString(),channel:account.value}
 if(!$('#redditFields').hidden)Object.assign(post,{title:$('#postTitle').value,community:$('#community').value})
 if(!$('#imageFields').hidden)Object.assign(post,{mediaId:$('#mediaId').value,mediaUrl:$('#mediaUrl').value})
 const title=account.text+' '+(post.community?'r/'+post.community+' '+post.title:'')
 startBusiness({...post,kind:'schedule',type:account.dataset.type,account:account.text})
}
function resumeWork(index){
 const turn=turns[index]
 if(locked||chatBusy||!turn?.work)return
 const task=turn.taskId&&data.find(x=>x.id===turn.taskId)
 if(turn.taskId&&(!task||task.done||task.date))return alert('This task was already scheduled, completed or removed. Check Tasks for the latest details.')
 turns.push({role:'user',content:'Continue with '+turn.work.subject},{role:'assistant',content:turn.content,work:turn.work,taskId:turn.taskId})
 updateChat()
}

function actionCard(turn,i){
 const {record:r,state,editing,calendar,email,error}=turn.action
 const summary=esc(r.title)+(r.notes?'<br>'+esc(r.notes):'')+'<br>'+esc([r.date&&workLabel(r.date),r.time||'No time',calendar?email:r.section].filter(Boolean).join(' · '))
 const control=(label,fn)=>button(label,fn+'('+i+')')
 const badge={pending:'Working on it…',confirmed:'✅ Confirmed',local:'Saved on this device',failed:'❌ Failed'}[state]
 const fields='<input aria-label="Task title" maxlength="850" required value="'+esc(r.title)+'"><input aria-label="Reminder date" type=date required value="'+esc(r.date)+'"><input aria-label="Reminder time" type=time value="'+esc(r.time||'')+'">'+(r.kind==='Rent'?'<input aria-label="Rent amount" type=number min=0 step=0.01 value="'+esc(r.amount||0)+'">':'')
 const note=['Memo','Note'].includes(r.kind)
 const follow=turn.action.followReview&&state==='draft'?'<small>'+(r.leadId?'The reminder time appears in CRM. ':'')+(r.calendarId?'Your linked Calendar event will also change. ':'')+'No message will be sent.</small>':''
 const details=(editing&&state==='draft'?(note?'<input aria-label="Note text" required value="'+esc(r.title)+'">':fields):note?esc(r.title):summary)+follow
 const buttons=state==='draft'?control('Confirm','confirmAction')+control('Edit','editAction')+control('Cancel','cancelAction'):state==='failed'?control('Retry','confirmAction'):''
 return '<section class="actionCard '+state+'"><strong>'+(calendar?'Google Calendar · 30 minutes · alert at start':recordLabel(r)+(r.section?' · '+esc(r.section):''))+'</strong><div onchange="rememberFields('+i+',this)">'+details+'</div><span role=status>'+esc(badge||'')+'</span> '+esc(error||'')+'<div>'+buttons+'</div></section>'+(r.kind==='Alarm'&&['local','confirmed'].includes(state)?phoneAlarmLink(r):'')+(turn.savedTask&&!calendar?taskControls(turn,i):'')
}
function refreshAction(i){
 if(locked)return
 const turn=turns[i]
 if(!turn)return
 const panel=$('[data-action="'+i+'"]')
 if(panel){
  panel.previousElementSibling.textContent=turn.content
  panel.innerHTML=actionCard(turn,i)
  panel.scrollIntoView({block:'nearest'})
 }
 persist()
}
function cancelAction(i){
 const t=turns[i]
 if(t.action.state!=='draft')return
 delete t.action;t.content='Cancelled. Nothing changed.'
 if(typeof voiceCardSettled==='function')voiceCardSettled(t)
 updateChat()
}
function editAction(i){
 const a=turns[i].action
 if(!a.editing){a.editing=true;refreshAction(i)}
 $('[data-action="'+i+'"] input')?.focus()
}
function calendarDraft(index,btn){
 const task=data.find(x=>x.id===turns[index].taskId&&!x.done)
 if(!task?.time||locked||chatBusy)return
 const preview=grant=>{
  if(locked||!btn.isConnected)return
  turns.push({role:'assistant',content:'Add this event to your calendar?',action:{calendar:true,email:grant.email,record:{...task},originalCalendar:{...task},state:'draft'}})
  updateChat()
 }
 const grant=grants.get('TaskCalendar')
 if(grant?.until>Date.now())preview(grant)
 else connectGoogle('TaskCalendar',btn.parentElement.querySelector('[role=status]'),preview)
}
async function writeCalendar(a){
 let grant=grants.get('TaskCalendar')
 if(!grant||grant.until<Date.now()+30000)grant=await renewCalendar(a.email)
 if(grant.email!==a.email||a.record.calendarEmail&&grant.email!==a.record.calendarEmail)throw Error('Reconnect the original Calendar account.')
 const r=a.record,start=new Date(r.date+'T'+r.time)
 const current=data.find(x=>x.id===r.id)
 if(current?.done||a.originalCalendar&&JSON.stringify(current)!==JSON.stringify(a.originalCalendar))throw Error('Task changed. Reopen it before updating Calendar.')
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(r.id))
 const id=r.calendarId||Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
 const body={id,summary:r.title,start:{dateTime:start.toISOString()},end:{dateTime:new Date(+start+1800000).toISOString()},reminders:{useDefault:false,overrides:[{method:'popup',minutes:0}]}}
 const url='https://www.googleapis.com/calendar/v3/calendars/primary/events'
 const options={headers:{Authorization:'Bearer '+grant.token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)}
 const submit=()=>fetch(r.calendarId?url+'/'+id:url,{...options,method:r.calendarId?'PATCH':'POST',body:JSON.stringify(body)})
 let res=await submit()
 if(res.status===401){
  grant=await renewCalendar(a.email)
  options.headers.Authorization='Bearer '+grant.token
  res=await submit()
 }
 if(res.status===401||res.status===403){grants.delete('TaskCalendar');throw Error('Reconnect Google Calendar to continue.')}
 if(res.status===409)res=await fetch(url+'/'+id,options)
 if(res.status!==200)throw Error('Google Calendar · HTTP '+res.status+' · Event unverified.')
 const event=await res.json()
 if(event.id!==id||event.status==='cancelled'||event.summary!==r.title||Date.parse(event.start?.dateTime)!==+start||!event.reminders?.overrides?.some(x=>x.method==='popup'&&x.minutes===0))throw Error('Check the event in Calendar.')
 r.calendarId=id;r.calendarEmail=grant.email
 a.eventId=id
 const linked=data.find(x=>x.id===r.id)
 if(linked){
  if(linked.done)throw Error('Task already completed. Check Calendar.')
  Object.assign(linked,{calendarId:id,calendarEmail:grant.email,title:r.title,time:r.time,date:r.date})
  persist()
  if(!await queue)throw Error('Calendar link could not be saved.')
 }
}
async function writeTask(a){
 const r=a.record
 const same=x=>JSON.stringify(x)===JSON.stringify(r)
 const old=data.find(x=>x.id===r.id)
 if(a.followReview&&r.leadId&&!a.original&&!same(old)){
  const source=data.find(x=>x.id===r.leadId)
  if(!source||source.version!==a.crmVersion||source.stage==='Completed'||source.converted||
     data.some(x=>x.kind==='Task'&&x.leadId===r.leadId&&!x.done)){
   throw Error('Follow-up changed. Reopen your follow-ups to review the latest reminder.')
  }
 }
 if(!same(old)){
  if(a.local||JSON.stringify(old)!==JSON.stringify(a.original)||data.some(x=>x.id!==r.id&&!x.done&&x.kind===r.kind&&((r.workKey&&x.workKey===r.workKey)||(x.title===r.title&&x.date===r.date&&(x.time||'')===(r.time||'')))))throw Error('Check Tasks for a duplicate or newer edit.')
  if(r.kind==='Note')r.expires=Date.now()+86400000
  if(old)data=data.map(x=>x===old?r:x)
  else data.unshift(r)
  persist()
  if(!await queue){
   data=old?data.map(x=>x===r?old:x):data.filter(x=>x!==r)
   throw Error('Local save failed.')
  }
  syncMeals()
 }
 a.local=true
 if(r.leadId&&typeof window!=='undefined')window.crmReminderChanged?.(r.leadId)
 if(!canCloud()||r.kind==='Note')return 'local'
 return DSRuntime.verifyRecord(same)
}
async function confirmAction(i){
 const turn=turns[i],a=turn.action
 if(locked||!['draft','failed'].includes(a.state))return
 const r=a.record
 if(a.editing&&a.state==='draft'){
  const [title,date,time,amount]=$('[data-action="'+i+'"]').querySelectorAll('input')
  if(!title.value.trim()||(date&&!date.value)||(a.calendar||r.kind==='Alarm')&&!time.value){alert('Check the title, date and time.');return}
  if(amount){if(!amount.checkValidity()||!amount.value)return amount.reportValidity();r.amount=amount.value}
  if(r.kind==='Domain'&&!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(title.value.trim()))return alert('Check the domain name.')
  Object.assign(r,{title:title.value.trim(),date:date?.value||r.date,time:time?.value||''})
  if(r.exactDate){r.exactDate=r.date;r.workMonth=r.date.slice(0,7)}
 }
 if(r.kind==='Alarm'&&!r.time){a.editing=true;a.error='Choose an alarm time.';refreshAction(i);return}
 if(a.followReview&&!r.time){a.editing=true;a.error='Choose a reminder time.';refreshAction(i);return}
 if(r.time&&!(new Date(r.date+'T'+r.time)>Date.now())){
  a.state='draft';a.editing=true;a.error='Choose a future time.';refreshAction(i);return
 }
 if((a.calendar||r.calendarId)&&(!(grants.get('TaskCalendar')?.until>Date.now())||a.email!==grants.get('TaskCalendar')?.email)&&(!a.email||a.state==='failed')){
  const out=$('[data-action="'+i+'"] [role=status]')
  return connectGoogle('TaskCalendar',out,grant=>{
   a.email=grant.email;a.state='draft';a.error='';refreshAction(i)
  })
 }
 a.state='pending';a.error='';turn.content=a.calendar?'Adding your calendar event…':'Saving…'
 refreshAction(i)
 try{
  if(a.calendar){if(!a.originalCalendar)await writeTask(a);await writeCalendar(a);a.state='confirmed';turn.content='Added to Google Calendar with a reminder at '+r.time+'.'}
  else{
   const receipt=await writeTask(a)
   if(r.calendarId)await writeCalendar(a)
   a.state=receipt
   if(r.kind==='Alarm'){
    turn.content='Saved in Planner. Open Android Clock to activate the alarm.'
    if(turns[i]===turn)updateChat()
    return
   }
   turn.savedTask=true;turn.taskId=r.id;turn.pendingTask=r.time?null:r.id
   turn.content=['Memo','Note','Event'].includes(r.kind)?'Saved in '+recordLabel(r)+' · '+r.title:'Saved in '+(r.section&&r.section!=='Tasks'?r.section+' and ':'')+'Tasks. '+taskSentence(r)
  }
 }catch(e){
  a.state='failed'
  turn.content=a.local&&r.calendarId?'Task saved. Calendar update unverified.':a.local?'Saved locally. Cloud sync is unconfirmed.':'I couldn’t verify that save.'
  a.error=e.message
 }
 if(turns[i]===turn){
  refreshAction(i)
  if(typeof voiceCardSettled==='function')voiceCardSettled(turn)
 }
}

function explicitDraft(text){
 const s=text.trim().replace(/^(?:hey ds|hi|hello)[, ]+/i,'').replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/i,'')
 if(/^(?:(?:set|create|schedule) (?:me )?(?:an? |my )?)?alarm\b|^wake me up\b/i.test(s)&&! /\b(every|repeat|daily|weekdays?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(s)){
  const {date,time}=readWhen(s)
  return {state:'draft',autoDay:!date,editing:!time,record:{kind:'Alarm',id:crypto.randomUUID(),title:'DS alarm',time,date:date||(time&&time<=new Date().toTimeString().slice(0,5)?offsetDate(day,1):day)}}
 }
 const datedTask=s.match(/^my task (?:at |for )?(today|tomorrow)[, .]+i (?:want|need) to (.+)$/i)
 if(datedTask)return explicitDraft('Remind me to '+datedTask[2].replace(/[.!]+$/,'')+' '+datedTask[1])
 const note=s.match(/^(?:(?:add|create|write|take|make|save|keep|set|schedule) (?:a |an |this |my )?(?:new )?(?:in (?:my )?)?)?(?:(temporary|temp|permanent) )?(?:notes?|notepad|memo|remember that)\b(?: (?:in (?:my )?(?:notes|notepad)|that|to))?[: ,\-]*(.*)$/i)
 // Fast path uses the same proposal builder as the provider tools.
 const draft=(kind,title,date,time='',calendar=false)=>{
  if(!title||!date)return {calendar,state:'draft',editing:true,record:{id:crypto.randomUUID(),kind,title,date,time}}
  if(kind==='Note'||kind==='Memo')return proposal({name:'propose_note',args:{content:title,permanent:kind==='Memo',date}},s)
  if(kind==='Event')return proposal({name:'propose_planner_event',args:{event_name:title,date,time}},s)
  const section=workSections.find(([name,re])=>sectionsWithTasks.includes(name)&&re.test(title))
  return proposal({name:'propose_task_reminder',args:{title,date,time,module:section?.[0].toLowerCase()||'tasks',sync_google_calendar:calendar}},s)
 }
 const filing=s.match(/^(?:add|save|put|write) (.+?) (?:to|in|into) (?:my |the )?(?:planner )?(?:notes|notepad)[.!]?$/i)
 if(filing)return draft('Memo',filing[1].replace(/^a note[: ]+/i,''),day)
 if(note)return draft(/^temp/i.test(note[1]||'')?'Note':'Memo',note[2],day)
 const match=s.match(/^(?:(?:add|create|make|set|schedule|plan|book|put) (?:me )?(?:a |an |my |the |two |three |\d+ |some )?(?:new )?((?:google )?calendar events?|events?|meetings?|tasks?|reminders?)\b|remind me\b|schedule\b|(?:reminders?|events?):)(.*)$/i)
 if(!match||/^remind me in .+? (?:minutes?|hours?) to /i.test(s))return null
 const kind=/event|meeting/i.test(match[1]||'')||!match[1]&&/^schedule\b|^events?:/i.test(s)?'Event':'Task'
 const calendar=/calendar/i.test(match[1]||'')||/\b(?:to|in|on) (?:my )?(?:google )?calendar\b/i.test(s)
 const details=normalizePlanDate(match[2].replace(/\b(?:and (?:add|put|sync) (?:it )?)?(?:to|in|on) (?:my )?(?:google )?calendar\b/gi,'').replace(/^[: ,]+/,'')).replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: (?:fifteen|thirty|forty five))? [ap]\.?\s*m\b/gi,word=>readWhen(word).time||word)
 const when=readWhen(details)
 const chunks=details.split(/\s+(?:and then|and|then)\s+(?=(?:remind me to |to )?(?:call|visit|meet|buy|send|review|pay|check|renew|collect|pick up|go|book|finish|submit)\b)/i)
 if(kind==='Task'&&chunks.length>1&&chunks.length<=12){
  return chunks.flatMap(part=>explicitDraft('Remind me to '+part.replace(/^remind me to /i,'')+(!readWhen(part).date&&when.date?' '+when.date:'')))
 }
 const times=[]
 let title=details.replace(/\b(?:for |on )?(today|tomorrow|20\d\d-\d\d-\d\d)\b/gi,' ')
 title=title.replace(/\b(?:at\s+)?(?:\d{1,2}(?::\d\d)?\s*[ap]\.?m\.?|(?:[01]\d|2[0-3]):[0-5]\d)\b/gi,token=>{
  const value=readWhen(token).time||token.match(/\d\d:\d\d/)?.[0]
  if(!value)return token
  times.push(value);return ' § '
 })
 if(!times.length&&when.time)times.push(when.time)
 title=title.replace(/§(?:\s*(?:,|and|&|also|then|again|at|both|or)\s*)+§/gi,' § ').replace(/§/g,' ').replace(/\s+/g,' ').trim()
 .replace(/^(?:(?:to|for|at|on|about|both)\s+)+/i,'').replace(/(?:\s+(?:and|at|for|on|both|again|also)\b|[ ,.!?])+$/gi,'').trim()
 const entries=[...new Set(times.length?times:[''])].map(time=>{
  const date=when.date||(time?(new Date(day+'T'+time)>new Date()?day:offsetDate(day,1)):'')
  if(date&&(!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))return draft(kind,title,'',time,calendar)
  return draft(kind,title,date,time,calendar)
 })
 return entries.length===1?entries[0]:entries
}
function recordLabel(r){
 return {Alarm:'Planner alarm · finish in Clock',Memo:'Planner notepad',Note:'Notes · temporary, 24 hours',Event:'Planner event'}[r.kind]||'Task'
}

let pushReceipt='',pushStatus=''
function pushPanel(){
 if(!cloudMode)return ''
 const active=localStorage.dsPush==='yes'
 return '<section class="card"><h2>Background reminders</h2><p>Use encrypted sync and allow notifications on each device. Cloudflare stores a push address and alert times. Notifications hide task details. Recurring alerts cover the next 60 days and refresh on sync.</p>'+button(active?'Disable on this device':'Enable background reminders','togglePush(this)')+' <span role="status" data-push>'+esc(pushStatus)+'</span></section>'
}
function pushNotice(message){
 pushStatus=message
 for(const el of document.querySelectorAll('[data-push]'))el.textContent=message
}
function pushTimes(){
 const times=new Set(group('BusinessReport').map(x=>x.notifyAt).filter(Boolean))
 for(const item of reminderPlan()){
  // Only user-created schedules, not the default daily reports.
  if(['morning','evening','auditor','gst','auditor-last'].includes(item.id))continue
  const add=date=>times.add(new Date(date+'T'+item.time).getTime())
  if(item.cycle==='Once')add(item.date)
  else for(let i=0;i<60;i++){
   const date=offsetDate(day,i)
   if(occurs(item,date))add(date)
  }
 }
 return [...times].filter(t=>t>Date.now()).sort((a,b)=>a-b)
}
async function togglePush(btn){
 btn.disabled=true
 try{
  const off=localStorage.dsPush==='yes'
  if(!off&&!canCloud())throw Error('Enable encrypted sync under Devices first.')
  if(!navigator.serviceWorker||!window.PushManager||!window.Notification)throw Error('Use a supported browser or install DS.')
  if(!off&&await Notification.requestPermission()!=='granted')throw Error('Allow notifications in browser settings.')
  const registration=await navigator.serviceWorker.ready
  let sub=await registration.pushManager.getSubscription()
  if(off){
   if(sub){
    await api('push','POST',{action:'remove',endpoint:sub.endpoint})
    await sub.unsubscribe()
   }
   localStorage.dsPush='no';pushNotice('Background alerts disabled on this device.')
  }else{
   if(!sub){
    const key=(await api('push','POST',{action:'key'})).publicKey
    sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:un64(key.replaceAll('-','+').replaceAll('_','/'))})
   }
   if(locked)return
   const response=await api('push','POST',{action:'subscribe',endpoint:sub.endpoint})
   if(!response.ok)throw Error('Subscription failed.')
   localStorage.dsPush='yes'
   if(!data.some(r=>r.kind==='PushConfig'))data.push({id:'1a9bf365-dff6-4804-b9d1-8809ef2ac70b',kind:'PushConfig',key:'push'})
   pushReceipt='';persist()
   if(!await queue||!await syncNow())pushNotice('Subscription saved. Schedule unverified. Sync again.')
  }
  if(!locked)render()
 }catch(e){pushNotice(e.message)}
 finally{btn.disabled=false}
}

const sectionsWithTasks=['Domains','Vehicle','Rent','Solar','Billing']
function reviewWork(section,values={},original){
 if(locked||chatBusy)return
 const record={id:crypto.randomUUID(),kind:'Task',title:'',date:offsetDate(day,1),time:'09:00',...values,section}
 if(section==='Rent'&&record.kind==='Task'){record.kind='Rent';record.amount ||= '0'}
 if(section==='Billing'&&record.kind==='Task'){record.kind='Request';record.company ||=company}
 turns.push({role:'assistant',content:record.calendarId?'Confirm to update this task and its linked Google Calendar event.':'Review your '+section+' reminder.',action:{state:'draft',editing:true,email:record.calendarEmail,record,original:original&&{...original}}})
 go('Chat');updateChat()
}
function editWork(id){
 const old=data.find(x=>x.id===id)
 if(old)reviewWork(old.section||({Domain:'Domains',Rent:'Rent',Request:'Billing'}[old.kind]||'Tasks'),old,old)
}
let calendarRenewal
function renewCalendar(email){
 if(!email||locked)return Promise.reject(Error('Reconnect Google Calendar.'))
 if(calendarRenewal)return calendarRenewal
 calendarRenewal=new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe'),id=crypto.randomUUID()
  frame.hidden=true
  frame.src='/calendar-refresh.html#'+id
  const finish=()=>{window.removeEventListener('message',receive);clearTimeout(timeout);frame.remove()}
  const fail=()=>{finish();grants.delete('TaskCalendar');reject(Error('Reconnect Google Calendar and retry.'))}
  const timeout=setTimeout(fail,10000)
  async function receive(e){
   if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.id!==id)return
   if(e.data.ready){frame.contentWindow.postMessage({email,id},location.origin);return}
   if(!e.data.token||locked)return fail()
   try{
    const user=await googleRead(e.data.token,'https://www.googleapis.com/oauth2/v2/userinfo')
    if(locked||!frame.isConnected||user.email!==email)return fail()
    const grant={token:e.data.token,email,until:Date.now()+Number(e.data.seconds)*1000}
    grants.set('TaskCalendar',grant);finish();resolve(grant)
   }catch{fail()}
  }
  window.addEventListener('message',receive);document.body.append(frame)
 }).finally(()=>calendarRenewal=null)
 return calendarRenewal
}

function rememberFields(i,container){
 const action=turns[i]?.action
 if(locked||action?.state!=='draft')return
 const [title,date,time,amount]=container.querySelectorAll('input')
 if(!title)return
 if(!date){action.record.title=title.value;persist();return}
 Object.assign(action.record,{title:title.value,date:date.value,time:time.value})
 if(amount)action.record.amount=amount.value
 persist()
}

function pushSchedule(tag){return DSRuntime.pushSchedule(tag)}

async function copyWebhookToken(btn){
 try{
  const {verify}=await api('meta/verification','POST',{})
  if(locked||!btn.isConnected||!verify)return
  await navigator.clipboard.writeText(verify)
  btn.textContent='Copied · paste into Meta Webhooks only'
 }catch{btn.textContent='Copy failed · check DS sign-in and clipboard permission'}
}
