import {business} from './business.mjs'
export async function whatsapp(req,env,route){
 const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
 if(!env.INBOX||!env.WHATSAPP_PHONE_ID||!env.META_APP_SECRET||!env.WHATSAPP_TOKEN)return json({error:'WhatsApp inbox storage, phone or app credentials are missing.'},503)
 const enc=new TextEncoder()
 const secret=env.META_APP_SECRET.trim()
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const derive=async label=>Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('ds-inbox-v1/'+label)))).map(n=>n.toString(16).padStart(2,'0')).join('')
 const verify=await derive('verify')
 if(route==='verification')return json({verify})
 const config={VAULT:env.INBOX,WA_PHONE_ID:env.WHATSAPP_PHONE_ID.trim(),WA_TOKEN:env.WHATSAPP_TOKEN.trim().replace(/^Bearer\s+/i,''),WA_APP_SECRET:secret,WA_VERIFY_TOKEN:verify,WA_STORE_KEY:env.WA_STORE_KEY||await derive('storage'),WA_MODE:env.WA_MODE==='live'?'live':'test'}
 if(route==='leads'&&req.method==='POST'&&config.WA_MODE==='test'){
  const r=await fetch('https://graph.facebook.com/v25.0/'+config.WA_PHONE_ID+'?fields=verified_name,display_phone_number',{headers:{Authorization:'Bearer '+config.WA_TOKEN},redirect:'error'})
  const profile=await r.json()
  if(!r.ok||profile.verified_name!=='Test Number')return json({error:'Verify the phone and configure WA_MODE=live for a production sender.'},409)
 }
 return business(req,config,route)
}

export async function advertising(req,query,reply,claim,post){
 const q=await req.json()
 const fail=(error,status=403)=>reply({error},status)
 try{
  const permissions=await query('me/permissions?limit=100')
  if(!permissions.data?.some(x=>x.permission==='ads_management'&&x.status==='granted'))return fail('Grant ads_management in Meta and reconnect.')
  const accounts=(await query('me/adaccounts?fields=id,name,currency&limit=50')).data
  if(!q.account)return reply({accounts:accounts.map(({id,name,currency})=>({id,name,currency}))})
  const a=accounts.find(x=>x.id===q.account&&/^act_\d+$/.test(x.id))
  if(!a)return fail('Ad account access changed.')
  const get=async path=>(await query(a.id+'/'+path+'&limit=50')).data
  const ads=await get('ads?fields=id,name,status,effective_status,adset_id')
  const sets=await get('adsets?fields=id,name,daily_budget,lifetime_budget,campaign_id')
  const creatives=await get('adcreatives?fields=id,name')
  if(q.action==='list')return reply({ads,sets,creatives})
  if(q.approved!==true||!/^[a-f0-9-]{36}$/.test(q.operation))return fail('Confirm the ad change first.')
  const creating=q.action==='create'
  const ad=ads.find(x=>x.id===q.ad)
  const set=sets.find(x=>x.id===(creating?q.set:ad?.adset_id))
  if(!set||JSON.stringify(set)!==q.snapshot)return fail('Ad set changed. Refresh before confirming.',409)
  const status=creating?'PAUSED':q.action
  if(creating){
   if(!creatives.some(c=>c.id===q.creative)||typeof q.name!=='string'||!q.name.trim()||q.name.length>120)return fail('Choose a creative and an ad name.',400)
  }else if(!ad||!['ACTIVE','PAUSED'].includes(status)||ad.status!==q.before||ad.status===status)return fail('Ad status changed. Refresh first.',409)
  if(!await claim(q.operation))return fail('Already attempted. Check Ads Manager before retrying.',409)
  const result=await post(creating?a.id+'/ads':ad.id,creating?{name:q.name,status,adset_id:set.id,creative:JSON.stringify({creative_id:q.creative})}:{status})
  const id=creating?result.id:ad.id
  if(!/^\d+$/.test(id)||(!creating&&result.success!==true))throw Error()
  const check=await query(id+'?fields=id,status,effective_status')
  if(check.id!==id||check.status!==status)throw Error()
  return reply({id,status,effective:check.effective_status})
 }catch{return fail('Meta could not verify this request. Check permissions and current status in Ads Manager before retrying.',502)}
}
