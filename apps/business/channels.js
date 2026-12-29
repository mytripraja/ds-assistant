import {api} from './link.js'
const list=document.querySelector('#list')
function el(p,t,text='',cls=''){
 const node=document.createElement(t)
 node.textContent=text;node.className=cls;p.append(node);return node
}
function button(p,text,click,cls=''){
 const b=el(p,'button',text,cls);b.onclick=click;return b
}
export function banner(label,title,text){
 const b=el(list,'article','','channelHero')
 el(b,'small',label);el(b,'h2',title);el(b,'p',text)
 return b
}
function line(p,title,text){
 const row=el(p,'article','','channelRow')
 const content=el(row,'div')
 el(content,'h3',title);el(content,'p',text)
 return row
}
function external(p,label,url){
 const a=el(p,'a',label,'jump')
 a.href=url;a.target='_blank';a.rel='noopener'
}
const ds='https://assistant.deepusiva.com/#connections'
const meta='https://developers.facebook.com/apps/1698372541189032/'
export function whatsapp(profile,error,count,test,state){
 banner('PHONE PROFILE',profile?.rows?.[0]||'Phone profile unavailable',error||((test?'Test / Sandbox':'Live')+' · '+count+' incoming messages. Replies require confirmation within 24 hours.'))
 const checks={Subscribed:'The app subscribes to messages at the DS callback. Check the WhatsApp Business account subscription and test sender in Meta.',Unknown:'Check the callback, messages field and WhatsApp Business account subscription in Meta.',Missing:'Register the DS callback in WhatsApp configuration.',Inactive:'Verify the callback again in Meta.', 'Different callback':'Meta sends events to another URL. Check existing integrations before switching.', 'Messages disabled':'Subscribe to the messages field in Meta.'}
 const hook=line(list,'Meta webhook · '+state,checks[state])
 external(hook,'Check Meta',meta)
 if(!count&&!error){
  el(list,'h2','Inbox setup')
  const url='https://assistant.deepusiva.com/api/whatsapp/webhook'
  const row=line(list,'Webhook callback',url)
  button(row,'Copy URL',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(url);b.textContent='Copied'}catch{b.textContent='Select the URL to copy'}})
  external(line(list,'Verification token','Open WhatsApp webhook setup in DS Connections. Copy the private token into Meta.'),'Open DS',ds)
  external(line(list,'Incoming messages','Subscribe to messages for this number, then send a new message from another phone and refresh.'),'Open Meta',meta)
 }
}
export async function advertising(rows,current){
 const access=scope=>rows.find(x=>x.startsWith(scope+' · '))?.split(' · ')[1]?.split(' — ')[0]||'Unknown'
 const manage=access('ads_management')==='Granted',read=access('ads_read')==='Granted'
 const visible=rows.filter(x=>/ · act_[0-9]+$/.test(x))
 const blocked=!manage&&!read
 const hero=banner('AD ACCOUNT ACCESS',blocked?(access('ads_read')==='Missing'&&access('ads_management')==='Missing'?'Meta Ads blocked · permissions missing':'Ads access unverified'):!visible.length?'Checking ad account access':manage?'Manage ads':read?'Reporting access':'Permission required',manage?'Review every change. Activating an ad may spend your existing budget.':'In DS Connections choose Connect Meta Ads. Sign in with the Facebook profile that manages your ad account.')
 if(blocked||!visible.length)hero.style.background='#fff3de'
 el(hero,'p',visible.length?visible.join(' / '):'No ad account verified by reporting. DS sign-in and Meta Ads access are separate.')
 for(const item of rows.filter(x=>/^(Facebook profile|Ads login) · /.test(x)))el(hero,'p',item)
 external(hero,'Login configuration ↗',meta+'business-login/configurations/')
 external(hero,'Open DS Connections ↗',ds)
 if(!manage){
  el(list,'h2','Permission checks')
  for(const [name,key] of [['Campaign reporting','ads_read'],['Ad management','ads_management']]){
   const row=line(list,name,key)
   el(row,'span',access(key),'badge')
  }
  external(line(list,'Ad account assignment','Assign performance and campaign access to the connected identity.'),'Business settings','https://business.facebook.com/settings/ad-accounts')
 }
 const report=el(list,'details','','report')
 report.open=read
 el(report,'summary','Last 7 days and diagnostics')
 for(const row of rows)el(report,'p',row)
 if(!manage)return
 const {accounts}=await api('meta/advertising',{})
 if(!current())return
 hero.querySelector('h2').textContent=accounts.length?'Manage ads · '+accounts.length+' accounts visible':'Meta Ads · No ad accounts shared'
 if(accounts.length)hero.style.background=''
 for(const a of accounts){
  const wrap=el(list,'article')
  el(wrap,'h2',a.name+' · '+a.id+' · '+a.currency)
  const body=el(wrap,'section','','adBody')
  button(wrap,'Load ads',async()=>{
   body.textContent='Loading…'
   try{
    const data=await api('meta/advertising',{account:a.id,action:'list'})
    body.replaceChildren()
    manageAds(body,a,data)
   }catch(e){body.textContent=e.message}
  })
 }
}
function manageAds(body,a,{ads,sets,creatives}){
 el(body,'p','Showing up to 50 ads, ad sets and creatives. Budget values use Meta’s minor currency units.')
 const panel=el(body,'div','','tools')
 const name=el(panel,'input');name.placeholder='New ad name';name.maxLength=120
 function pick(label,items){
  const select=el(panel,'select')
  el(select,'option',label).value=''
  for(const x of items)el(select,'option',(x.name||label)+' · '+x.id).value=x.id
  return select
 }
 const set=pick('Ad set',sets),creative=pick('Creative',creatives)
 const preview=el(body,'div','','review')
 button(panel,'Review new ad',()=>review({action:'create',name:name.value.trim(),set:set.value,creative:creative.value}),'primary')
 for(const ad of ads){
  const row=line(body,ad.name,ad.id+' · '+ad.status+' · Delivery '+ad.effective_status)
  if(['ACTIVE','PAUSED'].includes(ad.status))button(row,ad.status==='ACTIVE'?'Pause':'Run',()=>review({ad:ad.id,before:ad.status,name:ad.name,set:ad.adset_id,action:ad.status==='ACTIVE'?'PAUSED':'ACTIVE'}))
 }
 function review(q){
  const s=sets.find(x=>x.id===q.set)
  preview.replaceChildren()
  if(!s||!q.name||q.action==='create'&&!q.creative){el(preview,'p','Enter a name and select a valid ad set and creative.');return}
  const budget=s.daily_budget?'Daily '+s.daily_budget:s.lifetime_budget?'Lifetime '+s.lifetime_budget:'Campaign budget not available here'
  el(preview,'h3',(q.action==='create'?'Create paused ad':q.action==='ACTIVE'?'Run ad':'Pause ad')+' · '+q.name)
  el(preview,'p',[a.name,a.id,s.name,s.id,q.ad||'Creative '+q.creative,budget,a.currency+' minor units'].join(' · '))
  if(q.action==='ACTIVE')el(preview,'strong','This may spend money. Verify the budget, audience and schedule in Ads Manager before confirming.')
  external(preview,'Check budget ↗','https://adsmanager.facebook.com/adsmanager/manage/ads?act='+a.id.slice(4))
  const controls=el(preview,'div')
  button(controls,'Confirm',async()=>{
   for(const b of body.querySelectorAll('button'))b.disabled=true
   try{
    const r=await api('meta/advertising',{...q,approved:true,account:a.id,snapshot:JSON.stringify(s),operation:crypto.randomUUID()})
    if(!r.id)throw Error('Unverified response.')
    preview.textContent='Confirmed · '+r.id+' · '+r.status+' · Delivery '+r.effective+'. Reload ads to update.'
   }catch(e){preview.textContent=e.message}
  },'primary')
  button(controls,'Edit',()=>{preview.replaceChildren();if(q.ad)panel.scrollIntoView();else name.focus()})
  button(controls,'Cancel',()=>preview.replaceChildren())
  preview.scrollIntoView({block:'center'})
 }
}
