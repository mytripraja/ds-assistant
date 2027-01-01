import {api,reminderLabel} from './link.js'
const $=s=>document.querySelector(s),list=$('#list'),modal=$('dialog')
const stages=['Qualification','Proposal','Negotiation','Won','Lost']
const config={
 leads:['Lead',['New','Contacted','Qualified','Unqualified'],'contact phone company source stage owner'],
 contacts:['Contact',['New','Contacted','Qualified','Won','Lost'],'contact phone company related stage owner'],
 companies:['Account',['Prospect','Customer','Partner'],'contact phone stage owner'],
 deals:['Deal',stages,'company related amount stage due owner'],
 activities:['Activity',['Open','In progress','Completed'],'type related due stage owner']
}
const labels={contact:'Email or social ID',phone:'Phone',related:'Related to',company:'Company',source:'Lead source',stage:'Status',amount:'Amount (₹)',due:'Due date',owner:'Owner',type:'Activity type',note:'Notes'}
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n)
let rows=[],demo=false,board=true,active
const byId=id=>rows.find(x=>x.id===id)
window.addEventListener('ds-reminder',({detail})=>{
 const row=byId(detail.id)
 if(row)row.reminder=detail.when
})
function el(p,tag,text='',cls='',click){
 const e=document.createElement(tag);e.textContent=text;e.className=cls
 if(click)e.onclick=click
 p.append(e);return e
}
const btn=(p,t,fn,c='')=>el(p,'button',t,c,fn)
const link=(p,t,route)=>{const a=el(p,'a',t);a.href='#'+route;return a}
const records=m=>rows.filter(x=>x.module===m)
const total=a=>a.reduce((n,x)=>n+(x.amount||0),0)
export function resetCRM(){rows=[];demo=false;modal.close();modal.replaceChildren();$('#sampleBar')?.remove()}
export const isDemo=()=>demo
export function sample(){
 demo=true
 rows=['Solar installation','Office retrofit','Panel maintenance','Rooftop survey','Annual service'].map((title,i)=>({id:'d'+i,module:'deals',title,company:['Aster','Northwind','Oak Studio','Blue Lake','Horizon'][i],stage:stages[i],amount:[64000,150000,42500,76000,9000][i]}))
 rows.push({id:'a',title:'Call Aster about site visit',module:'activities',type:'Call',stage:'Open',related:'d0'},{id:'l',module:'leads',title:'Anita Rao',company:'Cedar Works',stage:'New',source:'Website'})
 const banner=el(document.body,'div','Sample data · Changes are temporary','sample')
 banner.id='sampleBar';btn(banner,'Exit sample',()=>location.reload())
}
function open(title){
 modal.replaceChildren()
 const bar=el(modal,'div','','bar')
 el(bar,'h2',title)
 btn(bar,'Close',()=>modal.close())
 if(!modal.open)modal.showModal()
}
function detail(x){
 open(x.title)
 reminderLabel(modal,x)
 const box=el(modal,'dl')
 for(const [key,label] of Object.entries(labels)){
  if(x[key]===undefined||x[key]==='')continue
  el(box,'dt',label)
  el(box,'dd',key==='related'?byId(x.related)?.title||'Unavailable':key==='amount'?money(x.amount):x[key])
 }
 const actions=el(modal,'div','','tools')
 if(!x.converted)btn(actions,'Edit',()=>edit(x))
 if(x.module==='leads'&&!x.converted)btn(actions,'Convert lead',()=>edit(x,true),'primary')
 if(x.module!=='activities')btn(actions,'Log activity',()=>edit({module:'activities',related:x.id}))
 if(!demo&&!x.converted&&x.stage!=='Completed')btn(actions,'Review DS reminder',async()=>{
  try{await api('follow',{id:x.id});el(modal,'p','Review the task in DS Assistant.')}catch(e){el(modal,'p',e.message)}
 })
 const related=rows.filter(r=>r.related===x.id||r.id===x.converted)
 if(related.length)el(modal,'h3','Related records')
 for(const r of related)btn(modal,r.title,()=>detail(r))
}
function select(p,options){
 const field=el(p,'select')
 for(const item of options){
  const [v,t]=Array.isArray(item)?item:[item,item]
  el(field,'option',t).value=v
 }
 return field
}
function edit(x,convert=false){
 const [name,options,cols]=config[x.module]
 open(convert?'Convert '+x.title:(x.id?'Edit ':'Create ')+name)
 if(convert)el(modal,'p','Create a contact and link it to the matching account. A new account will be created if needed.')
 const f=el(modal,'form')
 const fields={}
 for(const key of convert?['createDeal','amount']:['title',...cols.split(' '),'note']){
  const label=el(f,'label',key==='title'?name+' name':key==='createDeal'?'Create a deal':labels[key])
  let input
  if(key==='stage')input=select(label,options)
  else if(key==='type')input=select(label,['Task','Meeting','Call'])
  else if(key==='related')input=select(label,[['','None'],...rows.filter(r=>r.id!==x.id&&r.module!=='activities').map(r=>[r.id,r.title+' · '+config[r.module][0]])])
  else {
   input=el(label,key==='note'?'textarea':'input')
   if(key!=='note')input.type=({amount:'number',due:'date',createDeal:'checkbox',phone:'tel'})[key]||'text'
   if(key==='amount'){input.min=0;input.step='.01'}
   input.maxLength=240
  }
  if(x[key]!=null&&x[key]!=='')input.value=x[key]
  input.required=key==='title'||key==='amount'&&!convert
  fields[key]=input
 }
 const submit=el(f,'button',convert?'Confirm conversion':'Save','primary')
 const msg=el(f,'p')
 f.onsubmit=async e=>{
  e.preventDefault()
  const y={...x}
  for(const [k,v] of Object.entries(fields))y[k]=k==='createDeal'?v.checked:k==='amount'?Number(v.value):v.value.trim()
  submit.disabled=true
  try{
   if(demo){
    if(convert){
     const contact={...x,module:'contacts',id:crypto.randomUUID()}
     rows.push(contact);y.converted=contact.id;y.stage='Converted'
     if(x.company){const org={module:'companies',title:x.company,id:crypto.randomUUID()};rows.push(org);contact.related=org.id}
     if(y.createDeal)rows.push({module:'deals',id:crypto.randomUUID(),title:x.company||x.title,related:contact.id,stage:stages[0],amount:y.amount})
    }
    if(x.id)Object.assign(x,y);else rows.push({...y,id:crypto.randomUUID()})
   }else await api(convert?'convert':'crm-save',y)
   modal.close();$('#refresh').click()
  }catch(e){msg.textContent=e.message;submit.disabled=false}
 }
}
function dashboard(home){
 if(home){
  const focus=el(list,'section','','salesFocus')
  const now=new Date()
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
  const pending=records('activities').filter(x=>x.stage!=='Completed')
  const dated=pending.filter(x=>x.due).sort((a,b)=>a.due.localeCompare(b.due))
  const next=dated[0]||pending[0]
  el(focus,'small',next?'NEXT FOLLOW-UP':'GET STARTED')
  if(next){
   const when=!next.due?'No due date':next.due<today?'Overdue · '+next.due:next.due===today?'Due today':next.due
   btn(focus,next.title+' →',()=>detail(next),'nextItem')
   el(focus,'p',[when,byId(next.related)?.title].filter(Boolean).join(' · '))
   reminderLabel(focus,next)
   const overdue=dated.filter(x=>x.due<today).length
   const dueToday=dated.filter(x=>x.due===today).length
   if(pending.length>1){
    const counts=[overdue&&overdue+' overdue',dueToday&&dueToday+' due today',pending.length-dated.length&&(pending.length-dated.length)+' without a date'].filter(Boolean)
    if(counts.length)link(focus,counts.join(' · ')+' →','activities')
   }
  }else el(focus,'h2','Add a lead or plan your next follow-up')
  const tools=el(focus,'div','','tools')
  for(const [module,title] of [['leads','+ New lead'],['activities','+ Follow-up'],['deals','+ New deal']])
   btn(tools,title,()=>edit({module}),module==='leads'?'primary':'')
 }

 const deals=records('deals'),openDeals=deals.filter(x=>!['Won','Lost'].includes(x.stage))
 const cards=el(list,'div','','metrics')
 for(const [label,value,route] of [
 ['Active leads',records('leads').filter(x=>!x.converted&&x.stage!=='Unqualified').length,'leads'],
 ['Open pipeline',money(total(openDeals)),'deals'],
 ['Won revenue',money(total(deals.filter(x=>x.stage==='Won'))),'deals'],
 ['Open activities',records('activities').filter(x=>x.stage!=='Completed').length,'activities']]){
  const a=link(cards,label,route);el(a,'strong',value)
 }
 const grid=el(list,'div','','panels'),pipeline=el(grid,'article')
 el(pipeline,'h2','Pipeline by stage')
 const values=stages.map(s=>total(deals.filter(x=>x.stage===s)))
 for(const [i,stage] of stages.entries()){
  const line=el(pipeline,'div','','line')
  el(line,'span',stage)
  const meter=el(line,'progress');meter.max=Math.max(...values,1);meter.value=values[i]
  el(line,'b',money(values[i]))
 }
 const tasks=el(grid,'article')
 el(tasks,'h2','Upcoming activities')
 const due=records('activities').filter(x=>x.stage!=='Completed').sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'))
 for(const x of due.slice(0,6))btn(tasks,x.title+' · '+(x.due||'No date'),()=>detail(x),'rowlink')
 if(!due.length)el(tasks,'p','No open activities.')
 btn(tasks,'+ Create activity',()=>edit({module:'activities'}))
 const sources=el(grid,'article')
 el(sources,'h2','Lead sources')
 const counts=new Map()
 for(const x of records('leads'))counts.set(x.source||'Unspecified',(counts.get(x.source||'Unspecified')||0)+1)
 for(const [name,count] of counts)el(sources,'p',name+' · '+count)
 if(!counts.size)el(sources,'p','Record a lead source to see the breakdown.')
 btn(sources,'+ Create lead',()=>edit({module:'leads'}),'primary')
 const performance=el(grid,'article')
 el(performance,'h2','Conversion')
 const leads=records('leads'),closed=deals.filter(x=>['Won','Lost'].includes(x.stage))
 for(const [name,items,n] of [['Leads converted',leads,leads.filter(x=>x.converted).length],['Closed deals won',closed,closed.filter(x=>x.stage==='Won').length]]){
  el(performance,'p',name+' · '+n+' of '+items.length+(items.length?' ('+Math.round(n/items.length*100)+'%)':''))
 }
}
function moduleView(view){
 const [name,options,cols]=config[view]
 const bar=el(list,'div','','tools')
 const query=el(bar,'input');query.placeholder='Search '+name.toLowerCase()+'s';query.type='search'
 const filter=select(bar,['All statuses',...options,...(view==='leads'?['Converted']:[])])
 filter.setAttribute('aria-label','Filter by status')
 if(view==='deals')btn(bar,board?'List view':'Board view',e=>{board=!board;e.target.textContent=board?'List view':'Board view';paint()})
 btn(bar,'+ Create '+name,()=>edit({module:view}),'primary')
 const results=el(list,'div','','results')
 let sort='title',dir=1
 function paint(){
  results.replaceChildren()
  const items=records(view).filter(x=>(!filter.selectedIndex||x.stage===filter.value)&&[x.title,x.contact,x.company,x.owner,x.phone,x.note].join(' ').toLowerCase().includes(query.value.toLowerCase()))
  items.sort((a,b)=>dir*String(a[sort]||'').localeCompare(String(b[sort]||''),'en',{numeric:true}))
  if(board&&view==='deals'){
   const lane=el(results,'div','','board')
   for(const stage of stages){
    const group=items.filter(x=>x.stage===stage)
    const col=el(lane,'div')
    el(col,'h3',stage+' · '+group.length)
    el(col,'small',money(total(group)))
    for(const x of group){
     const card=btn(col,x.title,()=>detail(x),'deal')
     el(card,'p',x.company||byId(x.related)?.title||'')
     el(card,'strong',money(x.amount))
     el(card,'small',x.due||'No close date')
    }
    btn(col,'+ Deal',()=>edit({module:view,stage}))
   }
   return
  }
  const table=el(results,'table')
  const head=el(el(table,'thead'),'tr')
  const keys=['title',...cols.split(' ')]
  for(const k of keys)btn(el(head,'th'),(labels[k]||name)+(sort===k?(dir===1?' ↑':' ↓'):''),()=>{dir=sort===k?-dir:1;sort=k;paint()})
  const body=el(table,'tbody')
  for(const x of items){
   const tr=el(body,'tr')
   for(const k of keys){
    const td=el(tr,'td')
    if(k==='title'){
     btn(td,x.title,()=>detail(x),'rowlink')
     reminderLabel(td,x)
    }
    else if(k==='stage')el(td,'span',x.stage||'—','pill')
    else td.textContent=(k==='related'?byId(x.related)?.title:k==='amount'?money(x.amount):x[k])||'—'
   }
  }
  el(results,'p',items.length?items.length+' records':'No matching records. Try another filter or create a '+name.toLowerCase()+'.')
 }
 query.oninput=filter.onchange=paint;paint()
}
export async function crmView(view,current){
 $('h1').textContent=({home:'Sales overview',reports:'Sales reports',companies:'Accounts'})[view]||view[0].toUpperCase()+view.slice(1)
 const result=demo?rows:await api('crm')
 if(!current())return
 rows=result
 $('#status').textContent=demo?'Sample workspace · No live actions':'DS vault · '+rows.length+' CRM records'
 if(config[view])moduleView(view)
 else dashboard(view==='home')
}
