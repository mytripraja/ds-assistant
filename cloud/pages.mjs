// Pages advanced mode. Only forward DS API calls to the deployed Worker.
const backend='https://ds-assistant.mytripraja.workers.dev'
export default {
 async fetch(request,env){
  const {pathname,origin}=new URL(request.url)
  if(!pathname.startsWith('/api/'))return env.ASSETS.fetch(request)
  const routes={'/api/speech':['POST'],'/api/session':['POST','DELETE'],'/api/config':['GET'],'/api/status':['GET'],'/api/chat':['POST'],'/api/vault':['GET','PUT']}
  const service=pathname.match(/^\/api\/services\/(WhatsApp|Facebook|Instagram|Notion)$/)?.[1]
  if(service)routes[pathname]=['GET']
  if(!routes[pathname]?.includes(request.method))return new Response(null,{status:404})
  if(origin!=='https://assistant.deepusiva.com'||(request.method!=='GET'&&request.headers.get('Origin')!==origin))return new Response(null,{status:403})
  const session=pathname==='/api/session'
  const cookie=(token,age)=>'__Host-ds='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age
  if((session||service)&&request.headers.get('X-DS')!=='1')return new Response(null,{status:403})
  if(session&&request.method==='DELETE')return Response.json({ok:true},{headers:{'Set-Cookie':cookie('',0),'Cache-Control':'no-store'}})
  const headers=new Headers({Origin:backend})
  for(const name of ['X-DS','X-DS-Language','Authorization','Content-Type']){
   if(request.headers.has(name))headers.set(name,request.headers.get(name))
  }
  const saved=request.headers.get('Cookie')?.match(/(?:^|; *)__Host-ds=([A-Za-z0-9_.-]+)(?:;|$)/)?.[1]
  if(!session&&saved&&!headers.has('Authorization'))headers.set('Authorization','Bearer '+saved)
  const token=headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1]
  if(session&&!token)return new Response(null,{status:401})
  const upstream=await fetch(backend+((session||service)?'/api/status':pathname),{method:session?'GET':request.method,headers,body:session?undefined:request.body,redirect:'manual'})
  if(!upstream.headers.get('content-type')?.includes('application/json'))return Response.json({error:'Backend unavailable'},{status:502})
  if(service&&upstream.ok&&token)return servicePreview(service,env)
  if((session||pathname==='/api/status')&&upstream.ok&&token){
   const claims=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
   const status=await upstream.json()
   return Response.json({...status,email:claims.email,expires:claims.exp},{headers:{'Cache-Control':'no-store',...(session?{'Set-Cookie':cookie(token,3600)}:{})}})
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
 if(!credential||/\s/.test(credential))return reply({error:'Check '+key+' in Pages. Paste the token only, then redeploy.'},503)
 const path=wa?'?fields=display_phone_number,verified_name':'/conversations?fields=updated_time,messages.limit(1){message}&limit=5&platform='+(name==='Instagram'?'instagram':'messenger')
 try{
  const r=await fetch(notion?'https://api.notion.com/v1/search':'https://graph.facebook.com/v24.0/'+id+path,{
   redirect:'error',headers:{Authorization:'Bearer '+credential,...(notion?{'Content-Type':'application/json','Notion-Version':'2022-06-28'}:{})},
   ...(notion?{method:'POST',body:JSON.stringify({page_size:10,filter:{property:'object',value:'page'}})}:{})})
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
  if(!r.ok)throw Error()
  const v=await r.json()
  if(wa&&!v?.display_phone_number)return reply({error:'WhatsApp returned no phone number. Check phone profile access.'},502)
  const rows=notion?v.results.map(x=>Object.values(x.properties).find(f=>f.type==='title')?.title.map(a=>a.plain_text).join('')||'Untitled page'):
   wa?[[v.verified_name,v.display_phone_number].filter(Boolean).join(' · ')]:v.data.map(x=>x.updated_time+' · '+(x.messages?.data?.[0]?.message||'No text preview'))
  return reply({rows})
 }catch{return reply({error:wa?'WhatsApp could not return a readable response. Try again.':'Provider unavailable. Check the integration permissions and credentials.'},502)}
}
