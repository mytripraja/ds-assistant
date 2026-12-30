import {search} from './search.mjs'
import {whatsapp,advertising} from './channels.mjs'
import {desk} from './desk.mjs'
import {limiter} from '../workers/api/routes/limits.mjs'
const limit=limiter()
// Pages advanced mode. Only forward DS API calls to the deployed Worker.
const backend='https://ds-assistant.mytripraja.workers.dev'
export default {
 async fetch(request,env){
  const limited=limit(request)
  if(limited)return limited
  const {pathname,origin}=new URL(request.url)
  if(pathname==='/api/whatsapp/webhook'&&['GET','POST'].includes(request.method)){
   if(env.INBOX)return whatsapp(request,env,'hook')
   const result=await fetch(backend+pathname+new URL(request.url).search,{method:request.method,headers:{'x-hub-signature-256':request.headers.get('x-hub-signature-256')||''},body:request.method==='POST'?request.body:undefined,redirect:'manual'})
   return result.status>=300&&result.status<400?new Response(null,{status:502}):result
  }
  if(!pathname.startsWith('/api/'))return env.ASSETS.fetch(request)
  if(request.url.split('?')[0]===callback&&request.method==='GET')return landing()
  const meta=pathname.match(/^\/api\/meta\/(start|finish|disconnect|verify|accounts|inbox|reply|advertising|subscription|verification)$/)?.[1]
  if(pathname==='/api/health'&&request.method==='GET')return health()
  const extra=['/api/search','/api/metric','/api/notify'].includes(pathname)
  const routes={'/api/leads':['GET','POST'],'/api/claim':['POST'],'/api/push':['POST'],'/api/speech':['POST'],'/api/session':['POST','DELETE'],'/api/config':['GET'],'/api/status':['GET'],'/api/chat':['POST'],'/api/vault':['GET','PUT']}
  const service=pathname.match(/^\/api\/services\/(WhatsApp|Facebook|Instagram|MetaAds|AdsCheck|Notion)$/)?.[1]
  const social=pathname==='/api/social'
  if(extra)routes[pathname]=['POST']
  if(social)routes[pathname]=['POST']
  if(meta)routes[pathname]=['POST']
  if(service)routes[pathname]=['GET']
  if(!routes[pathname]?.includes(request.method))return new Response(null,{status:404})
  if(origin!=='https://assistant.deepusiva.com'||(request.method!=='GET'&&request.headers.get('Origin')!==origin))return new Response(null,{status:403})
  const session=pathname==='/api/session'
  const cookie=(token,age)=>'__Host-ds='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age
  if((session||service||meta||social||extra)&&request.headers.get('X-DS')!=='1')return new Response(null,{status:403})
  if(session&&request.method==='DELETE'){
   const clear=new Headers({'Set-Cookie':cookie('',0),'Cache-Control':'no-store'})
   for(const name of ['state','grant','ads'])clear.append('Set-Cookie','__Host-dsm'+name+'=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
   return Response.json({ok:true},{headers:clear})
  }
  const headers=new Headers({Origin:backend})
  for(const name of ['X-DS','X-DS-Language','X-DS-Vocabulary','Authorization','Content-Type']){
   if(request.headers.has(name))headers.set(name,request.headers.get(name))
  }
  if(pathname==='/api/speech')headers.set('X-DS-Language','en')
  const saved=request.headers.get('Cookie')?.match(/(?:^|; *)__Host-ds=([A-Za-z0-9_.-]+)(?:;|$)/)?.[1]
  if(!session&&saved&&!headers.has('Authorization'))headers.set('Authorization','Bearer '+saved)
  const token=headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1]
  if(session&&!token)return new Response(null,{status:401})
  const inbox=pathname==='/api/leads'&&!!env.INBOX
  const upstream=await fetch(backend+((inbox||session||service||meta||social||extra)?'/api/status':pathname),{method:inbox||session||meta||social||extra?'GET':request.method,headers,body:inbox||session||meta||social||extra?undefined:request.body,redirect:'manual'})
  if(pathname==='/api/chat'&&upstream.status===200&&upstream.headers.get('content-type')==='application/x-ndjson')return new Response(upstream.body,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'}})
  if(!upstream.headers.get('content-type')?.includes('application/json'))return Response.json({error:'Backend unavailable'},{status:502})
  if(inbox){
   if(!token||!upstream.ok||request.headers.get('X-DS')!=='1')return Response.json({error:'Sign in to DS first.'},{status:401})
   return whatsapp(request,env,'leads')
  }
  if(meta||service||social||extra){
   if(upstream.status>=500||upstream.status===429)return Response.json({error:'DS verification temporarily unavailable. Retry shortly.'},{status:upstream.status})
   if(!upstream.ok||!token)return Response.json({error:'Sign in to DS as owner first.'},{status:401})
   if(pathname==='/api/search')return search(request)
   if(meta==='subscription'){
    let state='Unknown'
    try{
     if(!env.META_APP_SECRET)throw Error()
     const check=await fetch('https://graph.facebook.com/v25.0/'+client_id+'/subscriptions',{
      headers:{Authorization:'Bearer '+client_id+'|'+env.META_APP_SECRET.trim()},redirect:'error',signal:AbortSignal.timeout(6000)})
     const body=await check.json()
     if(check.ok&&Array.isArray(body.data)){
      const sub=body.data.find(s=>s.object==='whatsapp_business_account')
      state=!sub?'Missing':sub.active===false?'Inactive':sub.callback_url!==origin+'/api/whatsapp/webhook'?'Different callback':
       !Array.isArray(sub.fields)?'Unknown':!sub.fields.some(f=>(f.name||f)==='messages')?'Messages disabled':sub.active===true?'Subscribed':'Unknown'
     }
    }catch{}
    return Response.json({state},{headers:{'Cache-Control':'no-store'}})
   }
   if(meta==='verification')return whatsapp(request,env,'verification')
   if(extra)return integration(request,env,token,pathname==='/api/notify')
   if(social){
    const q=await request.clone().json().catch(()=>null)
    if(['schedule','cancel'].includes(q?.action)){
     if(q.approved!==true||!q.operation)return Response.json({error:'Confirm the reviewed post first.'},{status:400})
     const receipt=await fetch(backend+'/api/claim',{method:'POST',headers,redirect:'manual',body:JSON.stringify({id:q.operation})})
     if(receipt.status!==200||(await receipt.json()).id!==q.operation)return Response.json({error:'Already attempted or unavailable. Check the Postiz queue.'},{status:409})
    }
    return socialSchedule(request,env)
   }
   if(meta||['Instagram','Facebook','MetaAds','AdsCheck'].includes(service))return handleMeta(meta||service,request,env,token)
   return servicePreview(service,env)
  }
  if((session||pathname==='/api/status')&&upstream.ok&&token){
   const claims=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
   const status=await upstream.json()
   const setup={Sentry:!!env?.SENTRY_DSN,PostHog:!!env?.POSTHOG_KEY,Resend:!!env?.RESEND_API_KEY,Notion:!!env?.NOTION_TOKEN,Postiz:!!(env?.POSTIZ_API_URL&&env?.POSTIZ_API_KEY),WhatsApp:!!(env?.WHATSAPP_PHONE_ID&&env?.WHATSAPP_TOKEN),Meta:!!env?.META_APP_SECRET}
   return Response.json({...status,setup,email:claims.email,expires:claims.exp},{headers:{'Cache-Control':'no-store',...(session?{'Set-Cookie':cookie(token,3600)}:{})}})
  }
  return new Response(upstream.body,{status:upstream.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 }
}

async function servicePreview(name,env){
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private,no-store'}})
 const notion=name==='Notion',wa=name==='WhatsApp'
 const key=notion?'NOTION_TOKEN':wa?'WHATSAPP_TOKEN':'META_PAGE_TOKEN'
 const idKey=wa?'WHATSAPP_PHONE_ID':'META_PAGE_ID'
 const id=env[idKey]
 if(!env[key]||(!notion&&!/^\d+$/.test(id||'')))return reply({error:'Setup required in Cloudflare Pages secrets. Add '+key+(notion?'':' and '+idKey)+'.'},503)
 const credential=String(env[key]).trim().replace(/^Bearer\s+/i,'').trim()
 if(wa&&!/^[A-Za-z0-9._~-]+$/.test(credential))return reply({error:'Invalid WhatsApp token format. Copy only the access token from Meta into WHATSAPP_TOKEN and redeploy.'},503)
 if(!credential||/\s/.test(credential))return reply({error:'Check '+key+' in Pages. Paste the token only, then redeploy.'},503)
 const path=wa?'?fields=display_phone_number,verified_name':'/conversations?fields=updated_time,messages.limit(1){message}&limit=5&platform='+(name==='Instagram'?'instagram':'messenger')
 try{
  const r=await fetch(notion?'https://api.notion.com/v1/search':'https://graph.facebook.com/v25.0/'+id+path,{
   redirect:'manual',headers:{Authorization:'Bearer '+credential,...(notion?{'Content-Type':'application/json','Notion-Version':'2022-06-28'}:{})},
   ...(notion?{method:'POST',body:JSON.stringify({page_size:10,filter:{property:'object',value:'page'}})}:{})})
  if(wa&&r.status>=300&&r.status<400)return reply({error:'Meta redirected the WhatsApp request. Check the Phone Number ID and app configuration.'},502)
  if(!r.ok && wa){
   const info=(await r.json().catch(()=>null))?.error
   const code=Number.isSafeInteger(info?.code)?info.code:0
   const reason=info?.error_subcode===463?'Token expired. Generate a new test token and update WHATSAPP_TOKEN in Pages, then redeploy.':
    code===190||r.status===401?'Token rejected. Replace WHATSAPP_TOKEN with a fresh token for this test number and redeploy Pages.':
    code===100||code===803?'Check that the Phone Number ID belongs to this token and the app can access it.':
    code===10||code===200||r.status===403?'Check whatsapp_business_management permission and access to the test number.':
    r.status===429||[4,17,613].includes(code)?'Request limit reached. Try again later.':'Phone profile request failed.'
   return reply({error:'WhatsApp (HTTP '+r.status+(code?', Meta '+code:'')+'). '+reason},502)
  }
  if(!r.ok&&!notion){
   const code=(await r.json().catch(()=>null))?.error?.code
   return reply({error:name+' HTTP '+r.status+(Number.isInteger(code)?' · Meta '+code:'')+' · '+(code===190?'Session expired. Connect Meta again.':name==='Instagram'?'Check the linked professional account and instagram_manage_messages.':'Check Page messaging access and pages_messaging.')},code===190?403:502)
  }
  if(!r.ok)throw Error()
  const v=await r.json().catch(()=>null)
  if(wa&&!v)return reply({error:'WhatsApp returned invalid data (HTTP '+r.status+'). Retry the phone profile check.'},502)
  if(wa&&!v?.display_phone_number)return reply({error:'WhatsApp returned no phone number. Check phone profile access.'},502)
  const rows=notion?v.results.map(x=>Object.values(x.properties).find(f=>f.type==='title')?.title.map(a=>a.plain_text).join('')||'Untitled page'):
   wa?[[v.verified_name,v.display_phone_number].filter(Boolean).join(' · ')]:v.data.map(x=>x.updated_time+' · '+(x.messages?.data?.[0]?.message||'No text preview'))
  return reply({rows,...(!wa&&!notion?{account:(env.META_PAGE_NAME||"Page")+" · "+id}:{})})
 }catch{return reply({error:wa?'DS could not reach the WhatsApp phone profile API. Retry shortly.':'Provider unavailable. Check the integration permissions and credentials.'},502)}
}

const callback='https://assistant.deepusiva.com/api/meta/callback'
const client_id='1698372541189032',config_id='1199424295766849'
const graph='https://graph.facebook.com/v25.0/'
function landing(){
 // A same-origin request from this page can use the Strict DS session cookie.
 const nonce=crypto.randomUUID()
 return new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>DS · Meta</title>
 <h2>DS Assistant</h2><p id="result">Checking Meta login…</p><a href="/#connections">Return to Connections</a>
 <script nonce="${nonce}">
 const query=new URLSearchParams(location.search),out=document.getElementById('result')
 history.replaceState(null,'',location.pathname)
 const code=query.get('code'),state=query.get('state')
 if(!code||!state)out.textContent='Meta login incomplete. Return to Connections and try again.'
 else fetch('/api/meta/finish',{method:'POST',redirect:'error',headers:{'X-DS':'1','Content-Type':'application/json'},body:JSON.stringify({code,state})})
 .then(r=>r.json()).then(async v=>{
   if(!v.ok)return v
   const check=await fetch('/api/meta/verify',{method:'POST',body:JSON.stringify({adsOnly:v.adsOnly===true}),headers:{'X-DS':'1'},redirect:'error'})
   const result=await check.json()
   return result.ok?v:result
 }).then(v=>out.textContent=v.ok&&v.adsOnly?'Ads account verified · '+v.account+(v.manage?' · Management permission granted.':' · Reporting only.')+' Refresh Meta Ads in CRM.':v.ok?'Meta access saved on this browser until '+new Date(v.until).toLocaleString()+'. Check each service in Connections.':v.error||'Please reconnect.')
 .catch(()=>out.textContent='Could not complete login. Return to Connections and retry.')
 </script>`,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
}
async function handleMeta(action,req,env,session){
 const headers=new Headers({'Cache-Control':'private,no-store'})
 const reply=(data,status=200)=>Response.json(data,{status,headers})
 const fail=(error,status=400)=>reply({error},status)
 const set=(key,value,age)=>headers.append('Set-Cookie','__Host-dsm'+key+'='+value+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age)
 const get=key=>(req.headers.get('Cookie')||'').split(/; */).find(s=>s.startsWith('__Host-dsm'+key+'='))?.slice(11+key.length)
 if(action==='disconnect'){set('state','',0);set('grant','',0);set('ads','',0);return reply({ok:true})}
 const ads=action==='MetaAds'||action==='AdsCheck',preview=ads||action==='Facebook'||action==='Instagram'
 if(preview&&!ads&&!get('grant')&&env.META_PAGE_TOKEN)return servicePreview(action,env)
 const secret=env.META_APP_SECRET?.trim()
 if(!secret)return fail('Add META_APP_SECRET as a production Pages secret and redeploy DS.',503)
 // A refreshed, already verified Firebase token retains sub and auth_time.
 let binding=session
 try{
  const c=JSON.parse(atob(session.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
  if(c.sub&&Number.isInteger(c.auth_time))binding=JSON.stringify([c.sub,c.auth_time])
 }catch{}
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',enc.encode('DS-meta:'+secret+':'+binding)),'AES-GCM',false,['encrypt','decrypt'])
 async function save(name,value,age){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(name)},key,enc.encode(JSON.stringify([Date.now()+age*1000,value])))
  if(bytes.byteLength>2900)throw Error()
  set(name,btoa(String.fromCharCode(...iv,...new Uint8Array(bytes))),age)
 }
 async function read(name){
  try{
   const bytes=Uint8Array.from(atob(get(name)),c=>c.charCodeAt(0))
   const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:enc.encode(name)},key,bytes.slice(12))
   const [until,value]=JSON.parse(new TextDecoder().decode(data))
   if(until>Date.now())return value
  }catch{}
 }
 if(action==='start'){
  const state=crypto.randomUUID()
  const input=await req.json().catch(()=>null)
  const adsOnly=input?.adsOnly===true
  await save('state',{state,adsOnly,remember:input?.remember===true},600)
  const params=adsOnly?{scope:'ads_read,ads_management',auth_type:'rerequest'}:{config_id,auth_type:'rerequest'}
  return reply({url:'https://www.facebook.com/v25.0/dialog/oauth?'+new URLSearchParams({client_id,...params,state,response_type:'code',redirect_uri:callback})})
 }
 try{
  const options={redirect:'manual',signal:AbortSignal.timeout(15000)}
  if(action==='finish'){
   const {state,code}=await req.json()
   const pending=await read('state')
   if(!state||state!==pending?.state||typeof code!=='string'||!code||code.length>8192)return fail('Login expired. Connect Meta again.',403)
   set('state','',0)
   const r=await fetch(graph+'oauth/access_token',{...options,method:'POST',body:new URLSearchParams({client_id,client_secret:secret,code,redirect_uri:callback})})
   const v=await r.json().catch(()=>null)
   if(!r.ok||!v?.access_token)return fail('Meta declined login. Check the app secret and redirect URI, then reconnect.',502)
   let token=v.access_token,age=Number(v.expires_in)||3600
   // Some business grants do not support exchange. Keep the original lifetime on failure.
   if(pending.remember&&age<2592000){
    try{
     const exchange=await fetch(graph+'oauth/access_token',{...options,method:'POST',body:new URLSearchParams({client_id,client_secret:secret,grant_type:'fb_exchange_token',fb_exchange_token:token})})
     if(exchange.ok){
      const extended=await exchange.json()
      if(extended.access_token&&extended.expires_in>age&&extended.access_token.length<2100){
       token=extended.access_token
       age=Number(extended.expires_in)
      }
     }
    }catch{}
   }
   age=Math.min(pending.remember?2592000:3600,age)
   if(!Number.isSafeInteger(age)||age<1)return fail('Meta returned an expired grant. Reconnect Meta.',403)
   if(pending.adsOnly){
    const inspect=async path=>{
     const res=await fetch(graph+path,{...options,headers:{Authorization:'Bearer '+token}})
     const data=await res.json()
     if(!res.ok||!Array.isArray(data.data))return null
     return data.data
    }
    const permissions=await inspect('me/permissions?limit=100')
    if(!permissions)return fail('Meta could not verify ad permissions. Your previous connection was kept.',502)
    const has=k=>permissions.some(p=>p.permission===k&&p.status==='granted')
    if(!has('ads_read')&&!has('ads_management'))return fail('Meta returned no Ads permissions. Use the app administrator profile and review access in Facebook Business Integrations.',403)
    const accounts=await inspect('me/adaccounts?fields=id,name&limit=25')
    if(!accounts?.some(a=>/^act_[0-9]+$/.test(a.id)))return fail('Meta granted permissions but no ad account could be verified. Check which assets you shared. Previous access was kept.',403)
    await save('ads',token,age)
    return reply({ok:true,adsOnly:true,until:Date.now()+age*1000,account:accounts[0].name+' · '+accounts[0].id,manage:has('ads_management')})
   }
   await save('grant',token,age)
   return reply({ok:true,until:Date.now()+age*1000})
  }
  const dedicated=((ads||action==='advertising')&&get('ads'))||(action==='verify'&&(await req.json().catch(()=>null))?.adsOnly===true)
  const grant=await read(dedicated?'ads':'grant')
  if(!grant)return fail(get('grant')?'Meta access expired or belongs to an earlier DS sign-in. Reconnect Meta.':'No saved Meta access in this browser. Connect Meta on this device.',403)
  if(action==='verify')return reply({ok:true})
  const query=async path=>{
   const r=await fetch(graph+path,{...options,headers:{Authorization:'Bearer '+grant}})
   if(!r.ok){
    const code=(await r.json().catch(()=>null))?.error?.code
    throw Object.assign(Error(),{http:r.status,meta:Number.isSafeInteger(code)?code:0})
   }
   return r.json()
  }
  const claim=async id=>{
   const r=await fetch(backend+'/api/claim',{method:'POST',headers:{Origin:backend,Authorization:'Bearer '+session,'X-DS':'1','Content-Type':'application/json'},body:JSON.stringify({id}),redirect:'error'})
   return r.status===200&&(await r.json()).id===id
  }
  if(action==='advertising')return advertising(req,query,reply,claim,async(path,fields)=>{
   const r=await fetch(graph+path,{...options,method:'POST',headers:{Authorization:'Bearer '+grant},body:new URLSearchParams(fields)})
   if(!r.ok)throw Error()
   return r.json()
  })
  if(['accounts','inbox','reply'].includes(action))return await desk(action,req,query,graph,reply,claim)
  if(ads){
   function reason(e){
    const n=e.meta
    const detail=n===190?'Session expired. Reconnect Meta.':
     [10,200,294].includes(n)||e.http===403?'Check ads_read and permission to view performance on this ad account, then reconnect Meta.':
     [4,17,613,80004].includes(n)||e.http===429?'Request limit reached. Retry later.':
     n===100?'Meta rejected the request. Check the account assignment and API fields.':'Could not load data. Retry shortly.'
    return (e.http?'HTTP '+e.http+(n?', Meta '+n:'')+' · ':'')+detail
   }
   if(action==='AdsCheck'){
    const rows=[dedicated?'Ads login · Dedicated':'Ads login · Facebook Login for Business']
    try{
     const user=await query('me?fields=id,name')
     if(user.name)rows.push('Facebook profile · '+user.name)
    }catch{}
    let grants
    try{
     const result=await query('me/permissions?limit=100')
     if(Array.isArray(result.data))grants=new Set(result.data.filter(x=>x.status==='granted').map(x=>x.permission))
    }catch{}
    for(const scope of ['ads_read','ads_management']){
     rows.push(scope+' · '+(!grants?'Unknown — permission list unavailable':grants.has(scope)?'Granted':'Missing — this login did not grant access. Choose Connect Meta Ads in DS Connections.'))
    }
    rows.push('Reports cover the last seven days.')
    let accounts
    try{accounts=(await query('me/adaccounts?fields=id,name,currency&limit=25')).data}
    catch(e){return reply({rows:[...rows,reason(e),'Business Settings → Ad accounts → assign View performance to the connected identity. Check the app role for Standard Access.']})}
    if(!accounts?.length)return reply({rows:[...rows,'No ad account visible. Share the account in Business Settings and reconnect.']})
    await Promise.all(accounts.slice(0,5).map(async account=>{
     if(!/^act_\d+$/.test(account.id))return
     rows.push(account.name+' · '+account.id)
     try{
      const result=await query(account.id+'/insights?level=campaign&date_preset=last_7d&fields=campaign_name,spend,clicks,impressions,actions&limit=50')
      if(!Array.isArray(result.data))throw Error()
      if(!result.data.length)rows.push(account.name+' · No campaign activity reported.')
      for(const c of result.data){
       const leads=c.actions?.find(a=>a.action_type==='lead')?.value
       rows.push([account.name,c.campaign_name,(c.spend??'Unavailable')+' '+account.currency,(c.impressions??'Unavailable')+' impressions',(c.clicks??'Unavailable')+' clicks',(leads??'Unreported')+' leads'].join(' · '))
      }
      if(result.paging?.next)rows.push('Showing the first 50 campaigns.')
     }catch(e){rows.push(account.name+' · '+reason(e))}
    }))
    if(accounts.length>=5)rows.push('Showing up to five accounts.')
    return reply({rows})
   }
   let accounts
   try{
    accounts=(await query('me/adaccounts?fields=id,name,currency&limit=25')).data
    if(!Array.isArray(accounts))throw Error()
   }catch(e){return fail('Ad account list · '+reason(e),502)}
   if(!accounts.length)return fail('No ad accounts returned. Share your ad account and check ads_read in the login configuration.')
   const rows=await Promise.all(accounts.map(async a=>{
    const label=a.name+' · '
    if(!/^act_[0-9]+$/.test(a.id))return label+'Missing account ID'
    try{
     const report=await query(a.id+'/insights?level=account&date_preset=last_7d&fields=spend,clicks,impressions')
     if(!Array.isArray(report.data))throw Error()
     const i=report.data[0]
     return label+(i?i.spend+' '+a.currency+' · '+i.clicks+' clicks · '+i.impressions+' impressions':'No activity reported for the last 7 days')
    }catch(e){return label+'Insights · '+reason(e)}
   }))
   return reply({rows})
  }
  const pages=await query('me/accounts?fields=id,name,access_token&limit=100')
  const page=env.META_PAGE_ID?pages.data.find(p=>p.id===env.META_PAGE_ID):pages.data.length===1&&!pages.paging?.next?pages.data[0]:null
  if(!page&&pages.data.length>1)return reply({rows:[],account:'Multiple Pages shared. Choose one in DS Business.'})
  if(!page?.access_token)return fail('No accessible Page. Check pages_show_list and the shared Page.')
  return servicePreview(action,{META_PAGE_ID:page.id,META_PAGE_NAME:page.name,META_PAGE_TOKEN:page.access_token})
 }catch{return fail(action==='finish'?'DS could not finish the Meta login exchange. Return to Connections and start a fresh login.':ads?'Could not load Meta Ads. Retry shortly.':'Meta request failed. Check business permissions and reconnect.',502)}
}

async function socialSchedule(request,env){
 const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
 if(!env.POSTIZ_API_URL||!env.POSTIZ_API_KEY)return reply({error:'Publishing is off. Connect a Postiz server and social accounts first.'},503)
 try{
  const base=env.POSTIZ_API_URL.replace(/\/$/,'')
  if(new URL(base).protocol!=='https:')throw Error()
  const call=async(path,method='GET',body)=>{
   const r=await fetch(base+path,{method,redirect:'manual',headers:{Authorization:env.POSTIZ_API_KEY,'Content-Type':'application/json'},body:body&&JSON.stringify(body)})
   if(!r.ok)throw Error()
   if(method==='DELETE'){
    if(r.status===204)return {}
    const receipt=await r.json()
    if(receipt?.error||!(receipt===true||receipt?.success===true||receipt?.id===path.slice(7)))throw Error()
    return {}
   }
   return r.json()
  }
  const q=await request.json()
  if(q.action==='status'&&typeof q.id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(q.id)){
   const at=Date.parse(q.date)
   const params=new URLSearchParams({startDate:new Date(at-86400000).toISOString(),endDate:new Date(at+86400000).toISOString()})
   const item=(await call('/posts?'+params)).posts?.find(p=>p.id===q.id)
   if(!item)return reply({error:'Post not found in Postiz for this date.'},404)
   return reply({id:item.id,status:({PUBLISHED:'Published',ERROR:'Failed',QUEUE:'Scheduled',DRAFT:'Draft'})[item.state]||'Unverified'})
  }
  if(q.action==='cancel'&&/^[\w-]{1,120}$/.test(q.id)&&typeof q.id==='string'){
   await call('/posts/'+q.id,'DELETE')
   return reply({cancelled:true,id:q.id})
  }
  const channels=(await call('/integrations')).filter(x=>!x.disabled&&!x.reconnectSuggested&&['facebook','instagram','instagram-standalone','reddit','x'].includes(x.identifier)).map(({id,name,identifier})=>({id,name,identifier}))
  if(q.action==='channels')return reply({channels})
  const type=channels.find(c=>c.id===q.channel)?.identifier
  if(!type||q.action!=='schedule'||typeof q.text!=='string'||!q.text.trim()||q.text.length>10000||!(Date.parse(q.date)>Date.now()+60000))return reply({error:'Select an account, enter a post and choose a time over one minute ahead.'},400)
  const settings={__type:type},image=[]
  if(type==='x')settings.who_can_reply_post='everyone'
  if(type==='facebook')settings.post_type='post'
  if(type.startsWith('instagram')){
   if(!q.mediaId||!q.mediaUrl||new URL(q.mediaUrl).protocol!=='https:')return reply({error:'Choose an uploaded Postiz image.'},400)
   image.push({id:q.mediaId,path:q.mediaUrl})
   settings.post_type='post'
  }
  if(type==='reddit'){
   if(!q.title?.trim()||!q.community||!/^\w+$/.test(q.community))return reply({error:'Enter a Reddit title and community without r/.'},400)
   settings.subreddit=[{value:{subreddit:q.community,title:q.title,type:'self',url:'',is_flair_required:false,flair:null}}]
  }
  const result=await call('/posts','POST',{type:'schedule',date:new Date(q.date).toISOString(),shortLink:false,tags:[],posts:[{integration:{id:q.channel},value:[{content:q.text,image}],settings}]})
  if(typeof result[0]?.postId!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(result[0].postId))throw Error()
  return reply({id:result[0].postId})
 }catch{return reply({error:'Could not confirm with Postiz. Check its queue before retrying.'},502)}
}

// Public probe exercises the production routing and owner configuration without a login.
async function health(){
 let ok=false
 try{
  const r=await fetch(backend+'/api/config',{headers:{Origin:backend},redirect:'manual'})
  const config=await r.json()
  ok=r.ok&&config.configured===true&&!!config.apiKey
 }catch{}
 return Response.json({ready:ok},{status:ok?200:503,headers:{'Cache-Control':'no-store'}})
}
async function integration(request,env,token,mail){
 const fail=(error,status=400)=>Response.json({error},{status})
 if(Number(request.headers.get('content-length'))>8192)return fail('Request too large.',413)
 const q=await request.json().catch(()=>null)
 if(!q)return fail('Invalid request.')
 const post=(url,data,headers={})=>fetch(url,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)})
 try{
  if(mail){
   if(!env.RESEND_API_KEY)return fail('Resend is not configured.',503)
   const owner=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).email
   if(!owner||q.to!==owner||q.approved!==true||q.action!=='notify'||typeof q.text!=='string'||!q.text.trim()||q.text.length>1600||!/^[a-f0-9-]{36}$/.test(q.operation))return fail('Review the owner address and message first.')
   const r=await post('https://api.resend.com/emails',{from:'DS Assistant <onboarding@resend.dev>',to:[owner],subject:'DS Assistant notification',text:q.text},{Authorization:'Bearer '+env.RESEND_API_KEY,'Idempotency-Key':'ds-'+q.operation})
   const v=await r.json()
   if(!r.ok||!v?.id)return fail(r.status===403?'Resend test mode requires the Resend owner address. Verify a sending domain for other recipients.':'Resend did not verify acceptance. HTTP '+r.status,502)
   return Response.json({id:v.id})
  }
  // Only fixed categories and coarse measurements leave DS. Never forward request headers.
  if(q.type==='error'&&['sync','auth','connection','runtime','promise','decrypt'].includes(q.area)){
   if(!env.SENTRY_DSN)return fail('Sentry unavailable.',503)
   const d=new URL(env.SENTRY_DSN)
   if(!/^o[0-9]+\.ingest\.de\.sentry\.io$/.test(d.hostname)||!/^\/[0-9]+$/.test(d.pathname))return fail('Check DSN.',503)
   const status=Number.isInteger(q.status)&&q.status>=400&&q.status<=599?q.status:0
   const r=await post('https://'+d.hostname+'/api'+d.pathname+'/store/',{event_id:crypto.randomUUID().replaceAll('-',''),platform:'javascript',level:'error',environment:'production',message:'DS '+q.area+' failure',tags:{area:q.area,http:String(status)}},{'X-Sentry-Auth':'Sentry sentry_version=7, sentry_key='+d.username})
   if(!r.ok||!(await r.json())?.id)return fail('Sentry rejected the event.',502)
  }else if(q.type==='usage'&&['Chat','Tasks','Notes','Planner','Devices','Connections','Reports','Startup'].includes(q.area)){
   if(!env.POSTHOG_KEY)return fail('PostHog unavailable.',503)
   const r=await post('https://eu.i.posthog.com/i/v0/e/',{api_key:env.POSTHOG_KEY,event:'ds_feature_opened',properties:{distinct_id:crypto.randomUUID(),feature:q.area,load_bucket:['fast','moderate','slow'].includes(q.speed)?q.speed:'unknown',$process_person_profile:false,$geoip_disable:true}})
   if(!r.ok)return fail('PostHog rejected the event.',502)
  }else return fail('Unsupported event.')
  return Response.json({ok:true})
 }catch{return fail('Provider response unavailable.',502)}
}
