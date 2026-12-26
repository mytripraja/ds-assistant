const bytes=new TextEncoder()
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('')
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
async function storageKey(env){
 if(!env.WA_STORE_KEY||env.WA_STORE_KEY.length<32)throw Error()
 return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',bytes.encode(env.WA_STORE_KEY)),'AES-GCM',false,['encrypt','decrypt'])
}
async function decrypt(row,key){
 const raw=Uint8Array.from(atob(row.body),c=>c.charCodeAt(0))
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12),additionalData:bytes.encode(row.id)},key,raw.slice(12))))
}
export async function business(req,env,route){
 if(route!=='hook'&&req.method!=='POST'&&!(route==='leads'&&req.method==='GET'))return response({},405)
 const box=env.VAULT.getByName('ds-business-v1')
 try{
  if(route==='claim'){
   const {id}=await req.json()
   if(!/^[a-f0-9-]{36}$/.test(id))return response({error:'Invalid action ID'},400)
   return await box.claim(id)?response({id}):response({error:'This action was already attempted. Verify delivery before creating another draft.'},409)
  }
  if(route==='hook'){
   if(req.method==='GET'){
    const q=new URL(req.url).searchParams
    return env.WA_VERIFY_TOKEN&&q.get('hub.mode')==='subscribe'&&q.get('hub.verify_token')===env.WA_VERIFY_TOKEN&&q.has('hub.challenge')?new Response(q.get('hub.challenge'),{headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}}):response({},403)
   }
   if(req.method!=='POST'||!env.WA_APP_SECRET||!env.WA_PHONE_ID)return response({},403)
   const sig=req.headers.get('x-hub-signature-256')||''
   if(!/^sha256=[a-f0-9]{64}$/.test(sig))return response({},403)
   if(+req.headers.get('content-length')>1048576)return response({},413)
   const raw=await req.arrayBuffer()
   const mac=await crypto.subtle.importKey('raw',bytes.encode(env.WA_APP_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify'])
   if(raw.byteLength>1048576||!await crypto.subtle.verify('HMAC',mac,Uint8Array.from(sig.slice(7).match(/../g),x=>parseInt(x,16)),raw))return response({},403)
   const event=JSON.parse(new TextDecoder().decode(raw)),key=await storageKey(env)
   if(event.object!=='whatsapp_business_account')return response({},400)
   const rows=[]
   for(const entry of event.entry||[])for(const change of entry.changes||[]){
    const v=change.value
    if(change.field!=='messages'||v?.metadata?.phone_number_id!==env.WA_PHONE_ID)continue
    for(const m of v.messages||[]){
     if(!m.id||!/^\d{6,16}$/.test(m.from)||!Number.isFinite(+m.timestamp))continue
     const id=hex(await crypto.subtle.digest('SHA-256',bytes.encode(m.id)))
     const lead={id,mid:m.id,phoneId:env.WA_PHONE_ID,from:m.from,name:v.contacts?.find(c=>c.wa_id===m.from)?.profile?.name||m.from,text:String(m.text?.body||m.button?.text||m.interactive?.button_reply?.title||'['+m.type+']').slice(0,4096),at:+m.timestamp*1000}
     const iv=crypto.getRandomValues(new Uint8Array(12))
     const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes.encode(id)},key,bytes.encode(JSON.stringify(lead)))
     rows.push({id,body:btoa(String.fromCharCode(...iv,...new Uint8Array(cipher)))})
    }
   }
   if(rows.length)await box.ingest(rows)
   return response({received:true})
  }
  if(!env.WA_PHONE_ID||!env.WA_STORE_KEY)return response({error:'Webhook not connected. Configure the WhatsApp Worker secrets.'},503)
  const key=await storageKey(env)
  if(req.method==='GET'){
   const leads=await Promise.all((await box.leads()).map(row=>decrypt(row,key)))
   return response({leads:leads.filter(x=>x.phoneId===env.WA_PHONE_ID),test:env.WA_MODE!=='live'})
  }
  const q=await req.json()
  if(!env.WA_TOKEN||!["live","test"].includes(env.WA_MODE))return response({error:'Configure WA_TOKEN and WA_MODE.'},503)
  if(q.approved!==true||typeof q.text!=='string'||!q.text.trim()||q.text.length>4096)return response({error:'Review your reply.'},400)
  const row=(await box.leads()).find(x=>x.id===q.lead)
  if(!row)return response({error:'Refresh Leads first.'},404)
  const lead=await decrypt(row,key)
  if(lead.phoneId!==env.WA_PHONE_ID||lead.from!==q.to||q.test!==(env.WA_MODE!=='live')||Date.now()-lead.at>=86400000||Date.now()<lead.at)return response({error:'Recipient changed or the free 24-hour service window closed. Refresh Leads.'},409)
  if(!/^[a-f0-9-]{36}$/.test(q.operation)||!await box.claim(q.operation))return response({error:'Already attempted. Verify delivery first.'},409)
  const r=await fetch('https://graph.facebook.com/v25.0/'+env.WA_PHONE_ID+'/messages',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+env.WA_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',type:'text',to:lead.from,context:{message_id:lead.mid},text:{body:q.text}})})
  const result=await r.json(),id=result.messages?.[0]?.id
  if(!r.ok||result.error||typeof id!=='string'||!id.startsWith('wamid.')||result.contacts?.[0]?.wa_id!==lead.from)return response({error:'WhatsApp acceptance unverified. Check the number and messaging permission.'},502)
  return response({id,test:env.WA_MODE!=='live'})
 }catch{return response({error:'Business request unverified. Check configuration or delivery.'},503)}
}
