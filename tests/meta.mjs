import assert from 'node:assert/strict'
import worker from '../cloud/pages.mjs'
const origin='https://assistant.deepusiva.com'
const call=(action,cookie='',body={},session='owner')=>worker.fetch(new Request(origin+'/api/'+action,{method:action.startsWith('services')?'GET':'POST',headers:{Origin:origin,'X-DS':'1',Cookie:'__Host-ds='+session+'; '+cookie},body:action.startsWith('services')?undefined:JSON.stringify(body)}),{META_APP_SECRET:'secret'})
global.fetch=async(url,o)=>{
 if(url.endsWith('/api/status'))return Response.json({})
 if(url.endsWith('/oauth/access_token'))return Response.json({access_token:'private'})
 assert.equal(o.headers.Authorization,'Bearer private')
 if(url.includes('/me/adaccounts?'))return Response.json({data:[{id:'act_123',name:'Test',currency:'INR'}]})
 assert(url.includes('/act_123/insights?')&&url.includes('date_preset=last_7d'))
 return Response.json({data:[{spend:10,clicks:2,impressions:100}]})
}
const start=await call('meta/start')
const cookie=r=>r.headers.getSetCookie().at(-1).split(';')[0]
const params=new URL((await start.json()).url).searchParams
assert.equal(params.get('redirect_uri'),origin+'/api/meta/callback')
const body={state:params.get('state'),code:'one'}
assert.equal((await call('meta/finish',cookie(start),{...body,state:'wrong'})).status,403)
assert.equal((await call('meta/finish',cookie(start),body,'other')).status,403)
const grant=await call('meta/finish',cookie(start),body)
assert.equal(grant.status,200)
assert(!cookie(grant).includes('private'))
assert.equal((await call('services/MetaAds',cookie(grant),{},'other')).status,403)
assert.deepEqual(await (await call('services/MetaAds',cookie(grant))).json(),{rows:['Test · 10 INR · 2 clicks · 100 impressions']})
const normal=global.fetch
global.fetch=async(url,o)=>url.includes("/me/permissions")?Response.json({data:[{permission:"ads_read",status:"granted"}]}):normal(url,o)
const ads=(await (await call("services/AdsCheck",cookie(grant))).json()).rows.join(" ")
assert.match(ads,/ads_read · Granted.*ads_management · Missing.*10 INR.*100 impressions.*Unreported leads/)
global.fetch=async(url,o)=>url.includes('/me/adaccounts?')?Response.json({error:{code:10,message:'private'}},{status:403}):normal(url,o)
const failure=await (await call('services/MetaAds',cookie(grant))).json()
assert.match(failure.error,/Ad account list.*Meta 10.*ads_read/)
assert.doesNotMatch(failure.error,/private/)
const realNow=Date.now
Date.now=()=>Number.MAX_SAFE_INTEGER
assert.equal((await call('services/MetaAds',cookie(grant))).status,403)

Date.now=realNow
const firebaseSession=(sub,auth_time,iat)=>'a.'+Buffer.from(JSON.stringify({sub,auth_time,iat})).toString('base64url')+'.c'
const first=firebaseSession('sample',1,1)
global.fetch=async(url,o)=>url.endsWith('/oauth/access_token')?Response.json({access_token:'private',expires_in:9000}):normal(url,o)
const login=await call('meta/start','',{remember:true},first)
const state=new URL((await login.json()).url).searchParams.get('state')
const kept=await call('meta/finish',cookie(login),{state,code:'sample'},first)
assert.match(kept.headers.getSetCookie().at(-1),/Max-Age=9000/)
assert.equal((await call('services/MetaAds',cookie(kept),{},firebaseSession('sample',1,2))).status,200)
assert.equal((await call('services/MetaAds',cookie(kept),{},firebaseSession('sample',2,2))).status,403)
assert.equal((await call('services/MetaAds',cookie(kept),{},firebaseSession('different',1,2))).status,403)

assert.equal((await call('meta/verify',cookie(kept),{},first)).status,200)
assert.equal((await call('meta/verify','',{},first)).status,403)
let exchanges=0
global.fetch=async(url,o)=>{
 if(!url.endsWith('/oauth/access_token'))return normal(url,o)
 if(o.body.get('grant_type')==='fb_exchange_token'){
  exchanges++
  assert.equal(o.body.get('fb_exchange_token'),'short')
  return Response.json({access_token:'private',expires_in:5184000})
 }
 return Response.json({access_token:'short',expires_in:1800})
}
const extended=await call('meta/finish',cookie(login),{state,code:'next'},first)
assert.match(extended.headers.getSetCookie().at(-1),/Max-Age=2592000/)
assert.equal((await call('services/MetaAds',cookie(extended),{},first)).status,200)
const brief=await call('meta/finish',cookie(start),body)
assert.match(brief.headers.getSetCookie().at(-1),/Max-Age=1800/)
assert.equal(exchanges,1)
console.log('Meta exchange, expiry, browser verification and isolation passed')

let sent=0,claimed=false,latest='m1'
global.fetch=async(url,o)=>{
 if(url.endsWith('/api/status'))return Response.json({})
 if(url.endsWith('/api/claim')){
  if(claimed)return Response.json({},{status:409})
  claimed=true
  return Response.json(JSON.parse(o.body))
 }
 if(url.includes('me/accounts?'))return Response.json({data:[{name:'First',id:'1',access_token:'token1'},{name:'Next',id:'2',access_token:'token2'}]})
 if(url.includes('instagram_business_account'))return Response.json({instagram_business_account:{id:'99',username:'test'}})
 assert.equal(o.headers.Authorization,'Bearer token2')
 if(url.includes('/2/conversations?'))return Response.json({data:[{messages:{data:[{id:latest,from:{id:'5'},created_time:new Date().toISOString(),message:'hello'}]}}]})
 assert.ok(url.endsWith('/2/messages'))
 sent++
 return Response.json({message_id:'ok',recipient_id:'5'})
}
const assets=await (await call('meta/accounts',cookie(grant))).json()
assert.equal(assets.accounts.length,2)
assert(!JSON.stringify(assets).includes('token'))
const draft={channel:'Instagram',page:'2',instagram:'99',id:'m1',to:'5',operation:crypto.randomUUID(),text:'Hello'}
const send=()=>call('meta/reply',cookie(grant),draft)
assert.equal((await send()).status,409)
draft.approved=true
latest='m2'
assert.equal((await send()).status,409)
assert.equal(sent,0)
latest='m1'
assert.deepEqual(await (await send()).json(),{id:'ok'})
assert.equal((await send()).status,409)
assert.equal(sent,1)
console.log('Sandbox accounts, recipient validation, stale replies, confirmation and duplicate protection passed')

const adsLogin=await call('meta/start','',{adsOnly:true})
const oauth=new URL((await adsLogin.json()).url).searchParams
assert.equal(oauth.get('scope'),'ads_read,ads_management')
assert.equal(oauth.has('config_id'),false)
assert.equal(oauth.get('auth_type'),'rerequest')
const complete=()=>call('meta/finish',cookie(adsLogin),{state:oauth.get('state'),code:'mock'})
global.fetch=async(url,o)=>url.includes('/me/permissions')?Response.json({data:[]}):normal(url,o)
assert.equal((await complete()).status,403)
global.fetch=async(url,o)=>url.includes('/me/permissions')?Response.json({data:[{permission:'ads_read',status:'granted'}]}):normal(url,o)
const verified=await complete()
assert.equal((await verified.json()).manage,false)
assert.match(cookie(verified),/^__Host-dsmads=/)
assert.equal((await call('meta/verify',cookie(verified),{adsOnly:true})).status,200)
assert.equal((await call('meta/verify',cookie(grant),{adsOnly:true})).status,403)
assert.equal((await call('services/MetaAds',cookie(verified))).status,200)
assert.equal((await call('meta/accounts',cookie(verified))).status,403)
console.log('Dedicated Ads consent, rejection, account check and isolation passed')
