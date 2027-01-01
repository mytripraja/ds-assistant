import {advertising,whatsapp,banner} from './channels.js'
import {crmView,resetCRM,isDemo} from './crm.js'
import {api,reminderLabel} from './link.js'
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
function message(m,target,test){
 const wa=target.channel==='WhatsApp'
 const box=card(m.name||m.from||'Conversation',m.text)
 add(box,'small',new Date(m.at).toLocaleString()+' · '+(m.from||'Sender unavailable'))
 if(m.from)add(box,'button','Save customer',()=>customerForm(box,{title:m.name||m.from,contact:m.from,account:target.instagram&&target.channel==='Instagram'?target.instagram:target.page||m.phoneId||'',channel:target.channel,stage:'New'}))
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
 const assist=add(box,'details','')
 add(assist,'summary','Draft with AI')
 add(assist,'p','Review the text shared with your AI provider. Remove private details. Only the reply draft will change.')
 const quote=add(assist,'textarea','')
 quote.value=String(m.text||'').slice(0,850)
 quote.setAttribute('aria-label','Customer text for AI')
 const provider=add(assist,'select','')
 provider.setAttribute('aria-label','Draft provider')
 for(const name of ['Gemini','Groq'])add(provider,'option',name)
 const note=add(assist,'p','')
 add(assist,'button','Choose shared memory',async()=>{
  try{
   const facts=await api('shared-memory')
   choices.replaceChildren()
   note.textContent=facts.length?'Select a fact to insert it into the text for AI.':'Share a memory in DS Assistant → Chat → Memory first.'
   for(const fact of facts)add(choices,'button',fact.category+' · '+fact.title,()=>{
    quote.value+='\nBusiness context: '+fact.title
    choices.replaceChildren()
    note.textContent='Review or remove the added context before generating.'
   })
  }catch(e){note.textContent=e.message}
 })
 const choices=add(assist,'div','')
 const generate=add(assist,'button','Generate draft',async()=>{
  const original=input.value
  generate.disabled=true
  note.textContent='Drafting…'
  try{
   const result=await api('reply-draft',{text:quote.value,provider:provider.value,reviewed:true})
   if(!input.isConnected||original!==input.value||confirm.disabled){note.textContent='Reply changed. Kept your version.';return}
   input.value=result.draft
   note.textContent='Review the draft above. Nothing sent.'
  }catch(e){note.textContent=e.message}
  finally{generate.disabled=false}
 })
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
 add(buttons,'button','Cancel',()=>{input.remove();assist.remove();buttons.remove();receipt.textContent='Draft discarded.'})
}
async function render(){
 const rev=++revision
 const view=location.hash.slice(1)||'home'
 const current=()=>rev===revision
 list.replaceChildren()
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+view))
 $('h1').textContent=({customers:'Customers',ads:'Meta Ads',whatsapp:'WhatsApp Business',inbox:selected?.label})[view]||'Social inbox'
 status.textContent='Checking access…'
 try{
  if(['home','reports','leads','contacts','companies','deals','activities'].includes(view))return await crmView(view,current)
  if(isDemo())throw Error('Sample mode. Connect DS Assistant to use your real accounts.')
  if(view==='customers'){
   const rows=await api('contacts')
   if(!current())return
   status.textContent=rows.length+' customers · Saved in your DS vault'
   const bar=add(list,'div','')
   add(bar,'button','Add customer',()=>customerForm(bar,{channel:'Manual',stage:'New'})).className='primary'
   const filter=add(bar,'select','')
   filter.setAttribute('aria-label','Pipeline stage')
   for(const stage of ['All stages',...stages])add(filter,'option',stage)
   const results=add(list,'div','')
   filter.onchange=()=>{
    results.replaceChildren()
    for(const x of rows.filter(x=>!filter.selectedIndex||x.stage===filter.value)){
     const box=add(results,'article','')
     add(box,'small',[x.stage,x.channel,x.account].filter(Boolean).join(' · '))
     add(box,'h2',x.title)
     reminderLabel(box,x)
     add(box,'p',[x.contact,x.note].filter(Boolean).join(' · '))
     const actions=add(box,'div','')
     add(actions,'button','Edit',()=>customerForm(box,x))
     add(actions,'button','Create follow-up',async()=>{
      try{await api('follow',{id:x.id});status.textContent='Review the task in the connected DS Assistant window.'}
      catch(e){status.textContent=e.message}
     })
    }
    if(!results.childElementCount)add(results,'p','No customers in this stage yet.')
   }
   filter.onchange()
   return
  }
  if(view==='ads'){
   const {rows}=await api('services/AdsCheck')
   if(!current())return
   status.textContent='DS connected · Ads access checked at '+new Date().toLocaleTimeString()
   await advertising(rows,current)
  }else if(view==='whatsapp'){
   const [inbox,profile]=await Promise.all([api('leads').catch(e=>({error:e.message})),api('services/WhatsApp').catch(()=>null)])
   if(!current())return
   const {leads=[],test,error}=inbox
   status.textContent=error?'Inbox unavailable':leads.length?'Review incoming enquiries':'No webhook messages received yet'
   const subscription=await api('meta/subscription',{}).catch(()=>null)
   if(!current())return
   whatsapp(profile,error,leads.length,test,subscription?.state||'Unknown')
   const ids=new Set(leads.map(m=>m.id))
   async function poll(){
    if(!current())return
    if(!document.hidden){
     try{
      const fresh=await api('leads')
      if(!current())return
      const incoming=fresh.leads.filter(m=>!ids.has(m.id))
      if(incoming.length){
       if(!list.querySelector('textarea,input')&&!document.querySelector('dialog[open]'))return render()
       for(const m of incoming.reverse()){
        message(m,{channel:'WhatsApp'},fresh.test)
        list.prepend(list.lastElementChild)
        ids.add(m.id)
       }
       status.textContent='New WhatsApp messages · '+incoming.length
      }else status.textContent=(leads.length?'Inbox checked':'No incoming messages recorded')+' · '+new Date().toLocaleTimeString()
     }catch(e){if(current())status.textContent='Inbox check failed · '+e.message}
    }
    if(current())setTimeout(poll,20000)
   }
   if(!error)setTimeout(poll,20000)
   for(const m of leads)message(m,{channel:'WhatsApp'},test)
   external(list,'a','Manage follow-ups in DS Leads ↗').href='https://assistant.deepusiva.com/#leads'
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
    const box=banner('BUSINESS PAGE',p.name||'Facebook Page','Page ID '+p.id)
    const ig=p.instagram
    add(box,'small',ig?'Instagram · '+(ig.name?'@'+ig.name+' · ':'')+ig.id:p.unknown?'Instagram access unavailable. Check instagram_basic, instagram_manage_messages and the linked professional account.':'No linked Instagram account visible.')
    if(!p.available){add(box,'p','Page messaging access required.');continue}
    const bar=add(box,'div','')
    for(const channel of ig?['Facebook','Instagram']:['Facebook'])add(bar,'button',channel+' inbox',()=>{
     selected={page:p.id,instagram:ig?.id,channel,label:channel+' · '+(channel==='Instagram'?ig.name||ig.id:p.name||p.id)}
     location.hash='inbox'
    })
   }
   external(list,'a','Manage shared Pages in DS Connections ↗').href='https://assistant.deepusiva.com/#connections'
  }
 }catch(e){
  if(!current())return
  status.textContent=e.message
  external(list,'a','Check sign-in and permissions in DS ↗').href='https://assistant.deepusiva.com/#connections'
 }
}
const stages=['New','Contacted','Qualified','Won','Lost']
function customerForm(box,x){
 box.querySelector('form')?.remove()
 const f=add(box,'form','')
 const fields={}
 for(const [key,label] of [['title','Customer name'],['contact','Phone, email or social ID'],['stage','Stage'],['note','Notes']]){
  const field=add(f,'label',label)
  const el=fields[key]=add(field,key==='stage'?'select':'input','')
  if(key==='stage')for(const stage of stages)add(el,'option',stage)
  el.value=x[key]||''
  el.maxLength=180
  el.required=key!=='note'
 }
 const submit=add(f,'button','Save')
 add(f,'button','Cancel',()=>f.remove()).type='button'
 const info=add(f,'p','')
 f.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true
  try{
   await api('contact',{...x,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]))})
   if(location.hash==='#customers')render()
   else location.hash='customers'
  }catch(err){info.textContent=err.message;submit.disabled=false}
 }
 fields.title.focus()
}
window.addEventListener('linked',()=>{resetCRM();render()})
window.addEventListener('disconnected',()=>{revision++;selected=null;resetCRM()})
$('#refresh').onclick=render
window.onhashchange=render
window.onpagehide=()=>{revision++;list.replaceChildren();status.textContent='Refresh to reload.'}
function external(...args){
 const a=add(...args)
 a.target='_blank'
 a.rel='noopener'
 return a
}
$('#launch').onclick=()=>$('#connect').click()
$('#demo').onclick=async()=>{
 const {sample}=await import('./crm.js')
 sample()
 $('#start').hidden=true
 if(location.hash==='#home')render()
 else location.hash='home'
}
$('#fileReader').onclick=async()=>{
 try{
  const {openReader}=await import('./files/reader.js')
  openReader(body=>api('file-review',body))
 }catch{status.textContent='File reader unavailable. Refresh CRM.'}
}
$('#webSearch').onclick=async()=>{
 try{
  const {openSearch}=await import('./files/search.js')
  openSearch(body=>api('web-search',body),body=>api('file-review',body))
 }catch{status.textContent='Web search unavailable. Refresh CRM.'}
}
$('#projects').onclick=async()=>{
 try{
  const {showProjects}=await import('./files/projects.js')
  showProjects(q=>api('projects',q),null)
 }catch{status.textContent='Refresh CRM to load projects.'}
}

if(typeof document!=='undefined'){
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
