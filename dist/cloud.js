const cloudMode=globalThis.location?.hostname==='assistant.deepusiva.com'||globalThis.location?.hostname==='ds-assistant.mytripraja.workers.dev'
const privateURL='https://daybook-desk-4821.silkypaste1024.chatgpt.site'
const edgeHost=['https://ds-assistant.mytripraja.workers.dev','https://assistant.deepusiva.com'].includes(globalThis.location?.origin)
let provider=edgeHost?'Gemini':'OpenAI'
if(cloudMode&&localStorage.dsProvider==='Groq')provider='Groq'
let googleState='Checking Google sign-in…',googleOK=false,googleTimer
function accountView(){
 return '<b>'+esc(googleState)+'</b> '+(googleOK?button('Sign out','endSession()'):'<a href="/login.html">Sign in with Google</a>')
}
function loginButtons(){
 return edgeHost?'<span data-google>'+accountView()+'</span> ':''
}
function showGoogle(label,ok){
 googleState=label;googleOK=ok
 for(const el of document.querySelectorAll('[data-google]'))el.innerHTML=accountView()
}
async function checkGoogle(){
 if(!edgeHost||locked)return
 clearTimeout(googleTimer)
 try{
  const status=await api('status')
  if(locked)return
  showGoogle('Signed in with Google'+(status.email?' · '+status.email:''),true)
  googleTimer=setTimeout(checkGoogle,Math.max(10000,((status.expires||Date.now()/1000+300)*1000-Date.now()+1000)))
 }catch(e){
  if(!locked)showGoogle(e.status===401?'Google signed out · Sign in to use cloud features':'Could not verify Google sign-in',false)
 }
}
async function endSession(){
 if(location.hostname==='assistant.deepusiva.com'){
  try{await api('session','DELETE')}catch{return alert('Unable to sign out. Reconnect and try again.')}
 }
 sessionStorage.removeItem('dsToken');lock()
}
function pickAI(name){provider=name;if(cloudMode)localStorage.dsProvider=name;switchAI(true)}
const hosted=edgeHost||globalThis.location?.origin===privateURL
const canCloud=()=>hosted&&localStorage.syncMode==='yes'
let clocks={},previous=new Map(),syncRoot=null,syncTimer,syncBusy=false,cloudStatus='Device only',lastTag='',syncGeneration=0,cloudAI=cloudMode
function b64(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
function durable(list){return list.filter(x=>!x.audio&&!x.expires&&x.kind!=='Note')}
function snapshotMap(list){return new Map(durable(list).map(x=>[x.id,JSON.stringify(x)]))}
function markChanges(){
 const current=snapshotMap(data)
 for(const id of new Set([...current.keys(),...previous.keys()])){
  if(!clocks[id]||current.get(id)!==previous.get(id))clocks[id]={at:Math.max(Date.now(),(clocks[id]?.at||0)+1),deleted:!current.has(id)}
 }
 previous=current
}
let phrasePairs=[]
function localSnapshot(){
 const value=deviceSnapshot()
 const chat=cloudMode&&typeof turns!=="undefined"?turns:[]
 if(!phrasePairs.length&&!chat.length)return value
 return {...(Array.isArray(value)?{records:value}:value),phrasePairs,chat}
}
function deviceSnapshot(){
 if(!hosted||(!canCloud()&&!Object.keys(clocks).length))return data
 markChanges()
 return {records:data,clocks}
}
function openSnapshot(v,base){
 if(cloudMode&&typeof turns!=="undefined")turns=Array.isArray(v.chat)?v.chat:[]
 if(cloudMode&&typeof turns!=='undefined')for(const t of turns){
  if(t.action?.state==='pending'){
   t.action.state='failed'
   t.content='Verification was interrupted. Check the saved item or retry.'
  }
 }
 phrasePairs=v.phrasePairs||[];syncRoot=base;clocks=v.clocks||{}
 data=Array.isArray(v)?v:v.records
 previous=snapshotMap(data)
}
function combine(local,remote){
 const records=new Map(local.records.map(r=>[r.id,r]))
 const incoming=new Map(remote.records.map(r=>[r.id,r]))
 const merged={...local.clocks}
 for(const [id,stamp] of Object.entries(remote.clocks)){
  if(!/^[a-f0-9-]{36}$/i.test(id)||!Number.isSafeInteger(stamp.at))throw Error('Invalid sync data.')
  const here=merged[id]
  if(here&&here.at>stamp.at)continue
  if(!stamp.deleted&&!incoming.has(id))throw Error('Incomplete cloud records.')
  merged[id]=stamp
  if(stamp.deleted)records.delete(id)
  else records.set(id,incoming.get(id))
 }
 return {records:Array.from(records.values()),clocks:merged}
}
async function sealKey(root,salt){
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},root,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function encryptCloud(k,salt,v){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const out=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(v)))
 return {salt:b64(salt),iv:b64(iv),cipher:b64(new Uint8Array(out))}
}
async function decryptCloud(k,p){
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(p.iv)},k,un64(p.cipher))
 const v=JSON.parse(new TextDecoder().decode(plain))
 newRecords([],v.records)
 return v
}
async function api(path,method='GET',body){
 const r=await fetch('/api/'+path,{...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout&&['status','chat','vault'].includes(path)?{signal:AbortSignal.timeout(path==='chat'?45000:10000)}:{}),method,headers:{...(edgeHost&&sessionStorage.dsToken?{Authorization:'Bearer '+(sessionStorage.dsToken||'')}:{}),'X-DS':'1','Content-Type':'application/json'},cache:'no-store',redirect:'error',body:body?JSON.stringify(body):undefined})
 if(edgeHost&&r.status===401){
  sessionStorage.removeItem('dsToken')
  if(!locked)showGoogle('Google sign-in required',false)
 }
 if(path==='chat'&&r.status===200&&r.headers?.get('content-type')?.includes('application/x-ndjson'))return readReply(r,showPartial)
 if(path==='vault'&&r.status!==200)throw Object.assign(Error('Vault request failed'),{status:r.status})
 const v=await r.json()
 if(!r.ok)throw Object.assign(Error(v.error||'Unavailable'),{status:r.status})
 return v
}
function statusText(s){
 cloudStatus=s
 for(const el of document.querySelectorAll?.('[data-sync]')||[])el.textContent=s
}
function planSync(wait=1800){
 clearTimeout(syncTimer)
 if(!canCloud()||locked)return
 syncTimer=setTimeout(syncNow,wait)
}
function chooseSync(){
 if(canCloud()){
  syncGeneration++;localStorage.syncMode='no';clearTimeout(syncTimer);statusText('Device only');render();return
 }
 if(edgeHost&&!googleOK)return alert('Sign in with Google before enabling sync.')
 if(!confirm('Sync permanent records to your private DS account? Your browser encrypts them with your vault passphrase. Use the same passphrase on all devices. Newer changes and deletions apply across devices. Export a backup first.'))return
 localStorage.syncMode='yes';lastTag='';statusText('Connecting…');render();syncNow()
}
let savedClocks=''
async function syncNow(){
 if(!canCloud()||locked)return
 if(syncBusy){planSync(4000);return}
 const epoch=syncGeneration
 const valid=()=>!locked&&canCloud()&&epoch===syncGeneration
 syncBusy=true;statusText('Syncing…')
 try{
  const {etag,payload}=await api('vault')
  if(!valid())return
  if(!etag||etag!==lastTag||savedClocks!==JSON.stringify(clocks)){
   const salt=payload?un64(payload.salt):crypto.getRandomValues(new Uint8Array(16))
   const k=await sealKey(syncRoot,salt)
   let remote={records:[],clocks:{}}
   if(payload)remote=await decryptCloud(k,payload)
   if(!valid())return
   markChanges()
   const combined=combine({records:durable(data),clocks},remote)
   const changed=JSON.stringify(combined.records)!==JSON.stringify(durable(data))||JSON.stringify(combined.clocks)!==JSON.stringify(clocks)
   const needsUpload=!etag||Object.keys(combined.clocks).some(id=>combined.clocks[id].at!==remote.clocks[id]?.at)
   const before=JSON.stringify(data)
   let tag=etag
   if(needsUpload){
    const encrypted=await encryptCloud(k,salt,combined)
    if(!valid()||before!==JSON.stringify(data))return
    tag=(await api('vault','PUT',{etag,payload:encrypted})).etag
    if(!tag)throw Error('Missing receipt')
   }
   if(!valid()||before!==JSON.stringify(data))return
   if(changed){
    const temp=data.filter(x=>x.expires||x.audio||x.kind==='Note')
    data=[...combined.records,...temp];clocks=combined.clocks;previous=snapshotMap(data)
    persist();syncMeals()
    // Update incoming tasks without destroying a draft in the editor.
    if(page==='Tasks'&&$('#taskRows'))$('#taskRows').innerHTML=taskRows()
    if(!document.activeElement?.matches?.('input,textarea,select')&&['Today','Transfer'].includes(page))render()
   }
   savedClocks=JSON.stringify(clocks);lastTag=tag
  }
  statusText('Synced · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))
  return true
 }catch(e){
  if(valid())statusText(e.name==='OperationError'?'Passphrases differ · sync paused':e.status===409?'Retrying changes…':e.status===401?'Sign in again':e.status?'Sync error · '+e.message:'Offline · changes pending')
 }finally{syncBusy=false;if(valid())planSync(savedClocks===JSON.stringify(clocks)?45000:12000)}
}
function cloudPanel(){
 return '<section class="cloudBox"><small>DEVICES</small><h2>Phone and PC</h2>'+loginButtons()+(hosted?
 '<p>Google sign-in and encrypted sync are separate. Use this site on both devices with the same account and vault passphrase. Sync while unlocked. The newest edit wins, including deletions. Temporary notes, voice recordings and chat stay local.</p><div class=row><b data-sync>'+esc(cloudStatus)+'</b>'+button(canCloud()?'Pause sync':'Enable encrypted sync','chooseSync()')+(canCloud()?button('Sync now','syncNow()'):'')+'</div><p>Pausing keeps the encrypted cloud copy. On a borrowed device use a private window and close all private tabs when finished.</p>':
 '<p>This installation works locally. For automatic sync use the same private site in both browsers. Move your existing records with encrypted transfer below.</p><a target="_blank" rel="noopener noreferrer" href="'+privateURL+'">Open private site ↗</a>')+'</section>'
}
function cloudSwitch(){
 if(edgeHost)return '<div class="modeBar">'+loginButtons()+['Gemini','Groq'].map(n=>button((cloudAI&&provider===n?'✓ ':'')+n,"pickAI('"+n+"')")).join('')+button(!cloudAI?'✓ On device':'On device','switchAI(false)')+'</div>'
 return hosted?'<div class="modeBar">'+button(cloudAI?'✓ Cloud chat':'Cloud chat','switchAI(true)')+button(!cloudAI?'✓ On device':'On device','switchAI(false)')+'</div>':''
}
function switchAI(use){const draft=$('#chatInput')?.value;cloudAI=use;render();if(draft)$('#chatInput').value=draft}
async function sendCloud(message,selected=provider,spoken=false){
 const prior=turns.at(-2)
 const include=prior?.source===selected&&prior.role==='assistant'&&$('#includeReply')?.checked
 if(include){
  let history=''
  for(let i=turns.length-2;i>=1&&i>=turns.length-6;i-=2){
   const reply=turns[i],question=turns[i-1]
   if(reply.source!==selected||question.role!=='user')break
   const pair='You: '+question.content+'\nDS: '+reply.content+'\n'
   if(new TextEncoder().encode(pair+history+message).length>1150)break
   history=pair+history
  }
  if(history)message=history+'Follow-up: '+message
 }
 let ready=edgeHost&&googleOK
 if(!ready){
  chatBusy=true
  try{ready=(await api('status')).ai}catch{}
  finally{chatBusy=false}
 }
 if(!ready){
  if(!locked){
   turns.push({role:'assistant',content:edgeHost?'Sign in with Google again or check the Worker secrets. Your message stayed here.':'No cloud AI key is configured. Your message stayed here. To use ChatGPT, copy the question and open ChatGPT above.'})
   updateChat()
  }
  return
 }
 if(locked||!confirm((include?'Send the text below to ':'Send only this message to ')+selected+'? Check for private details.\n\n'+message))return
 chatBusy=true;updateChat();showPartial("Thinking…")
 try{
  const instruction='Reply in English only. '
  const prompt=new TextEncoder().encode(instruction+message).length<=1200?instruction+message:message
  const send=()=>api('chat','POST',{message:prompt,provider:selected,stream:true})
  let a
  try{a=await send()}catch(error){
   if(!/service error \(50[234]\)/i.test(error.message)&&error.status!==503)throw error
   await new Promise(resolve=>setTimeout(resolve,850))
   if(locked||page!=='Chat')return
   try{a=await send()}catch(retry){
    if(!/service error \(50[234]\)/i.test(retry.message)&&retry.status!==503)throw retry
    turns.push({role:'assistant',content:selected+' is temporarily unavailable. Try “My day”, “Show my tasks” or “Daily report” here, or select '+(selected==='Gemini'?'Groq':'Gemini')+' and resend your question.'})
    return
   }
  }
  if(!locked){turns.push({role:'assistant',content:a.answer?.trim()||'Empty reply. Try again or select another provider.',source:selected});if(page==='Chat'&&!document.hidden&&(spoken||autoRead)&&a.answer?.length<=320)readLast()}
 }catch(e){
  if(!locked)turns.push({role:'assistant',content:edgeHost?(e.status?e.message:'Connection interrupted. Check your internet connection.'):'In-app cloud AI is unavailable. Use Open ChatGPT below and paste the question there, or switch to On device.'})
 }finally{chatBusy=false;updateChat()}
}
if(hosted)window.addEventListener('online',()=>planSync(500))

async function readReply(response,onText){
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let pending='',answer='',finished=false
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  const lines=(pending+decoder.decode(value,{stream:true})).split('\n')
  pending=lines.pop()
  for(const line of lines){
   if(!line)continue
   const event=JSON.parse(line)
   if(event.done)finished=true
   if(event.text){answer+=event.text;onText(answer)}
  }
 }
 if(!finished||!answer.trim())throw Error('Incomplete reply')
 return {answer}
}
function showPartial(text){
 if(locked||page!=='Chat')return
 const history=$('#history')
 if(!history?.querySelector)return
 let row=history.querySelector('[data-partial]')
 const follow=history.scrollHeight-history.clientHeight-history.scrollTop<90
 if(!row){
  row=document.createElement('article');row.className='assistant';row.dataset.partial='true'
  history.append(row)
 }
 row.textContent=text
 if(follow)history.scrollTop=history.scrollHeight
}
