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
let consentWindow
function connections(){
 return '<p>Choose a service to see what DS can read. Google access lasts until you lock DS or the grant expires. Nothing here goes to AI automatically.</p>'+loginButtons()+
 '<div>'+button('Connect Meta','metaLogin(true)')+button('End Meta session','metaLogin(false)')+'<p id=metaInfo role=status>Connect for up to one hour, then check Facebook, Instagram or MetaAds below.</p></div>'+
 '<details class=serviceHelp><summary>Set up a provider</summary><p>Google · In <a target="_blank" rel="noreferrer" href="https://console.cloud.google.com/apis/dashboard?project=ds-assistant-e0cda">Google Cloud</a>, enable Gmail, Calendar, People and Drive APIs as needed. Add https://assistant.deepusiva.com as a JavaScript origin on the web OAuth client. If the app is in testing, add each email as a test user.</p><p>In Cloudflare Pages → ds-assistant-web → Settings → Variables and Secrets, add production secrets, then redeploy. Keep tokens out of chat.</p><p>Notion · Create an internal read integration, share selected pages with it and set NOTION_TOKEN.</p><p>Facebook and Instagram · Set META_APP_SECRET for business login. Select one Page linked to a professional Instagram account. Ad reports require ads_read.</p><p>WhatsApp Business Platform · Set WHATSAPP_TOKEN and WHATSAPP_PHONE_ID for the registered phone. Only the business profile is retrieved.</p></details><input type=search class=serviceSearch placeholder="Find a connection" aria-label="Find a connection" oninput="filterServices(this.value)"><section id=serviceGrid>'+Object.entries(services).map(([name,[type,info]])=>{
  const g=grants.get(name)
  const active=g?.until>Date.now()
  const action=type==='server'?'Check access':type.includes('.')?(active?'Refresh':'Connect'):'Open'
  return '<article><div class=serviceMark>'+name.slice(0,2)+'</div><div><b>'+name+'</b><small>'+info+'</small>'+(active?'<small>'+esc(g.email)+'</small>':'')+'</div>'+button(action,"useService('"+name+"')")+(active?button('Disconnect',"grants.delete('"+name+"');render()"):'')+'<div role=status id="result'+name+'"></div></article>'
 }).join('')+'</section><p>Disconnect clears this tab’s access. <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">Manage Google permissions</a></p>'
}
async function googleRead(token,url){
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token},credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error(r.status===401?'Access expired. Disconnect and reconnect.':'Google denied access. Check API activation and permissions.')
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
function connectGoogle(name,out){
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
   grants.set(name,grant)
   setTimeout(()=>{if(grants.get(name)===grant){grants.delete(name);if(!locked&&page==='Connections')render()}},grant.until-Date.now())
   render();useService(name)
  }catch(err){out.textContent=err.message}
 }
 const watch=setInterval(()=>{
  if(!out.isConnected||locked||popup.closed){
   clear()
   if(out.isConnected&&!locked)out.textContent='Connection window closed. Try Connect again.'
  }
 },1000)
 const timer=setTimeout(clear,180000)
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
  const rows=type==='server'?(await api('services/'+name)).rows:await googleRows(name,g.token)
  if(locked||!out.isConnected)return
  out.textContent=rows.length?'':'Connected · No matching items'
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
  out.textContent=err.message
  if(err.status===403&&['Facebook','Instagram','MetaAds'].includes(name)){
   const login=document.createElement('button')
   login.textContent='Connect Meta'
   login.onclick=()=>metaLogin(true)
   out.append(login)
  }
 }
}

function simpleChat(){
 const last=turns.at(-1)
 const context=last?.role==='assistant'&&last.source===provider?'<label class=includeReply><input type=checkbox id=includeReply> Include the last answer in my next question</label>':''
 const history=turns.map(t=>'<article class="'+t.role+'"><b>'+(t.role==='user'?'You':'DS')+'</b><p>'+esc(t.content)+'</p></article>').join('')
 const welcome='<div class=intro><h2>What can I help with?</h2><div>'+button('Plan my day',"fillQuestion('My day')")+button('Review spending',"fillQuestion('Daily report')")+button('Connect an app',"go('Connections')")+'</div></div>'
 return '<section class=chatDesk><div id=history role=log aria-live=polite>'+(history||welcome)+'</div>'+context+
 '<section class=compose><p id=voiceReview role=status></p><textarea id=chatInput rows=3 maxlength=850 aria-label="Message DS" placeholder="Ask a question or tell me what to do" onkeydown="chatKey(event)"></textarea><div class=composeBar><select aria-label="AI provider" onchange="pickAI(this.value)"><option>Gemini</option><option '+(provider==='Groq'?'selected':'')+'>Groq</option></select>'+button('Record voice','captureClip()')+button('Send','askBrain()')+'</div><div id=clipBar role=status></div></section>'+
 '<div class=chatOptions><small>Cloud requests need your approval.</small><details><summary>Voice and account</summary>'+loginButtons()+'<p>Record up to 30 seconds. Listen first, then approve transcription by Groq.</p><select id=speechLang aria-label="Voice language" onchange="localStorage.dsClipLang=this.value">'+[['auto','Mixed / Tanglish'],['ta','Tamil'],['en','English']].map(([k,v])=>'<option value="'+k+'" '+(localStorage.dsClipLang===k?'selected':'')+'>'+v+'</option>').join('')+'</select>'+button('Choose microphone','chooseMic()')+'<span id=micChoice></span>'+button('Test microphone','captureClip(true)')+'<label><input type=checkbox style="width:auto" onchange="autoRead=this.checked" '+(autoRead?'checked':'')+'> Read replies aloud</label>'+button('Read last reply','readLast()')+button('Clear chat','clearBrain()')+'</details></div></section>'
}
function fillQuestion(s){
 const field=$('#chatInput')
 if(!field.value.trim())field.value=s
 field.focus()
}
function requestService(text){
 const q=text.toLowerCase().replace(/[.!?]+$/,'').replace(/^(?:please )?(?:open|show|check|read|connect|list)(?: me)? (?:my )?(?:google )?/,'')
 const name=Object.keys(services).find(k=>k.toLowerCase()===q)||({emails:'Gmail',email:'Gmail','gmail inbox':'Gmail','calendar events':'Calendar','whats app':'WhatsApp',documents:'Docs',spreadsheets:'Sheets'})[q]
 if(typeof name!=='string'||!Object.hasOwn(services,name))return false
 go('Connections')
 const article=$('#result'+name).closest('article')
 article.scrollIntoView({block:'center'})
 article.classList.add('highlight')
 if(grants.get(name)?.until>Date.now())useService(name)
 return true
}

function filterServices(value){
 for(const el of document.querySelectorAll('#serviceGrid article')){
  const matches=el.querySelector('b').textContent.toLowerCase().includes(value.trim().toLowerCase())
  el.style.display=matches?'':'none'
 }
}

async function metaLogin(connect){
 const info=document.getElementById('metaInfo')
 info.textContent=connect?'Opening Meta…':'Ending session…'
 try{
  const result=await api('meta/'+(connect?'start':'disconnect'),'POST',{})
  if(connect)location.assign(result.url)
  else {document.querySelectorAll('#serviceGrid [id]').forEach(el=>{if(/^result(Instagram|Facebook|MetaAds)$/.test(el.id))el.textContent=''})
   info.textContent='Meta login session ended.'}
 }catch(e){info.textContent=e.message}
}
