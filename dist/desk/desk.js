const $=s=>document.querySelector(s),list=$('#list'),status=$('#status')
let revision=0,selected
function add(parent,tag,text,click){
 const el=document.createElement(tag)
 el.textContent=text
 if(click)el.onclick=click
 parent.append(el)
 return el
}
function card(title,subtitle){
 const box=add(list,'article','')
 add(box,'h2',title)
 if(subtitle)add(box,'p',subtitle)
 return box
}
async function api(path,body){
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-DS':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error'})
 const data=await r.json()
 if(r.status!==200)throw Error(r.status===401?'Sign in to DS Assistant first.':data.error||'Request failed · '+r.status)
 return data
}
function message(m,target,test){
 const wa=target.channel==='WhatsApp'
 const box=card(m.name||m.from||'Conversation',m.text)
 add(box,'small',new Date(m.at).toLocaleString()+' · '+(m.from||'Sender unavailable'))
 const age=Date.now()-new Date(m.at).getTime()
 if(wa?!(age>=0&&age<86400000):!m.canReply){
  add(box,'p','Reply unavailable. Check the latest inbound message and 24-hour window.')
  return
 }
 const input=add(box,'textarea','')
 input.setAttribute('aria-label','Suggested reply')
 input.maxLength=1000
 input.value=/price|quote|cost/i.test(m.text)?'Thanks for your enquiry. Could you share your location and requirements so we can prepare a quote?':'Thanks for getting in touch. What would be a good time to follow up?'
 input.readOnly=true
 const buttons=add(box,'div',''),receipt=add(box,'p','')
 const operation=crypto.randomUUID()
 const confirm=add(buttons,'button',test?'Confirm test send':'Confirm',async()=>{
  if(!input.value.trim())return
  input.readOnly=true
  for(const b of buttons.children)b.disabled=true
  receipt.textContent='Submitting…'
  try{
   const payload={operation,approved:true,text:input.value.trim(),to:m.from}
   const result=wa?await api('leads',{...payload,lead:m.id,test}):await api('meta/reply',{...payload,...target,id:m.id})
   if(!result.id)throw Error('Missing message receipt.')
   receipt.textContent='Accepted by provider · '+result.id
  }catch(e){receipt.textContent=e.message+' Check delivery before trying again.'}
 })
 confirm.className='primary'
 add(buttons,'button','Edit',()=>{input.readOnly=false;input.focus()})
 add(buttons,'button','Cancel',()=>{input.remove();buttons.remove();receipt.textContent='Draft discarded.'})
}
async function render(){
 const rev=++revision
 const view=location.hash.slice(1)||'accounts'
 const current=()=>rev===revision
 list.replaceChildren()
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+view))
 $('h1').textContent=({ads:'Meta Ads',whatsapp:'WhatsApp Business',inbox:selected?.label})[view]||'Accounts'
 status.textContent='Checking access…'
 try{
  if(localStorage.dsTrustedOwner){
   try{await api('status')}catch{await (await import('/owner.js')).restore()}
  }
  if(!current())return
  if(view==='ads'){
   const {rows}=await api('services/AdsCheck')
   if(!current())return
   status.textContent='Read-only · Last 7 days. A missing ads_management permission alone does not prevent reporting with ads_read.'
   for(const row of rows)card(row)
  }else if(view==='whatsapp'){
   const {leads,test}=await api('leads')
   const profile=await api('services/WhatsApp').catch(()=>null)
   if(!current())return
   status.textContent=(test?'Test / Sandbox':'Live')+' · '+leads.length+' incoming messages · Confirm sends to the displayed number.'
   card('Phone profile',profile?.rows?.[0]||'Profile unavailable. Verify the WhatsApp number in DS.')
   for(const m of leads)message(m,{channel:'WhatsApp'},test)
   add(list,'a','Manage follow-ups in DS Leads ↗').href='/#leads'
  }else if(view==='inbox'&&selected){
   const target=selected
   const {messages}=await api('meta/inbox',target)
   if(!current())return
   status.textContent=messages.length?'Latest message from up to 20 conversations. Confirm sends the displayed draft.':'Meta returned no conversations. Check this account in Business Suite and verify messaging access.'
   for(const m of messages)message(m,target,false)
  }else{
   const {accounts,more}=await api('meta/accounts',{})
   if(!current())return
   status.textContent=accounts.length?(more?'First 25 Pages · ':'')+'Select an inbox. Only assets shared with this Meta login appear here.':'No Pages returned. Check Page assignments and pages_show_list.'
   for(const p of accounts){
    const box=card(p.name||'Facebook Page','Page ID '+p.id)
    const ig=p.instagram
    add(box,'small',ig?'Instagram · '+(ig.name?'@'+ig.name+' · ':'')+ig.id:p.unknown?'Instagram access could not be verified.':'No linked Instagram account visible.')
    if(!p.available){add(box,'p','Page messaging access required.');continue}
    const bar=add(box,'div','')
    for(const channel of ig?['Facebook','Instagram']:['Facebook'])add(bar,'button',channel+' inbox',()=>{
     selected={page:p.id,instagram:ig?.id,channel,label:channel+' · '+(channel==='Instagram'?ig.name||ig.id:p.name||p.id)}
     location.hash='inbox'
    })
   }
   add(list,'a','Manage shared Pages in DS Connections ↗').href='/#connections'
  }
 }catch(e){
  if(!current())return
  status.textContent=e.message
  add(list,'a','Check sign-in and permissions in DS ↗').href='/#connections'
 }
}
$('#refresh').onclick=render
window.onhashchange=render
window.onpagehide=()=>{revision++;list.replaceChildren();status.textContent='Refresh to reload.'}
render()
