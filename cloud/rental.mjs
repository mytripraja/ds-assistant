// Owner-authenticated, fixed-origin Rental Manager integration. Credentials
// encrypt before entering the DO; they never enter the browser vault, logs,
// query strings or AI prompts. No arbitrary URL or action forwarding.
const ENDPOINT='https://rent.deepusiva.com/api/v1/integration'
const pattern=/^rm_v1_[a-f0-9]{32}_[a-f0-9]{64}$/
const scopes=['houses:read','rent:read','rent:submit','rent:approve','rent:reject']
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const error=(status,message)=>Object.assign(Error(message),{status})
const encode=s=>new TextEncoder().encode(s)
const bytes=v=>Uint8Array.from(v.match(/../g).map(x=>parseInt(x,16)))
const hex=v=>[...new Uint8Array(v)].map(x=>x.toString(16).padStart(2,'0')).join('')
const configured=env=>typeof env.DS_RENTAL_CREDENTIAL_ENCRYPTION_KEY==='string'&&/^[a-f0-9]{64}$/.test(env.DS_RENTAL_CREDENTIAL_ENCRYPTION_KEY)
const aad=uid=>encode('ds-rental-v1:'+uid)
async function key(env){
 if(!configured(env))throw error(503,'Rental key encryption has not been configured.')
 return crypto.subtle.importKey('raw',bytes(env.DS_RENTAL_CREDENTIAL_ENCRYPTION_KEY),{name:'AES-GCM'},false,['encrypt','decrypt'])
}
export async function sealRentalKey(token,uid,env){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid)},await key(env),encode(token))
 return {v:1,iv:hex(iv),data:hex(payload)}
}
export async function openRentalKey(value,uid,env){
 if(!value||value.v!==1||!(/^[a-f0-9]{24}$/.test(value.iv))||!(/^[a-f0-9]{100,500}$/.test(value.data)))throw error(503,'Saved Rental Manager key cannot be opened. Reconnect it.')
 try{
  const raw=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(value.iv),additionalData:aad(uid)},await key(env),bytes(value.data)))
  if(!pattern.test(raw))throw Error()
  return raw
 }catch{throw error(503,'Saved Rental Manager key cannot be opened. Reconnect it.')}
}
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=300&&!v.includes('/')&&!/[\x00-\x1f]/.test(v)
function validatedConnection(data){
 if(data?.ok!==true||!Array.isArray(data.scopes)||!Array.isArray(data.propertyIds)||!data.propertyIds.every(validId)||!data.scopes.every(s=>scopes.includes(s)))throw error(502,'Unexpected Rental Manager response.')
 return {connected:true,keyId:typeof data.keyId==='string'?data.keyId:'',scopes:data.scopes,propertyIds:data.propertyIds,expiresAt:Number.isFinite(data.expiresAt)?data.expiresAt:null}
}
async function remote(token,body,fetcher){
 const res=await fetcher(ENDPOINT,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)})
 const data=await res.json().catch(()=>null)
 if(!res.ok){
  // A Rental Manager authentication failure is not a DS owner-login failure.
  const status=res.status===401?403:res.status>=400&&res.status<500?res.status:502
  throw error(status,res.status===401?'Rental API key is expired, revoked or invalid. Reconnect it.':status===502?'Rental Manager unavailable.':String(data?.error||'Rental Manager rejected the request.').slice(0,200))
 }
 if(!data||typeof data!=='object'||Array.isArray(data))throw error(502,'Unexpected Rental Manager response.')
 return data
}
function requestBody(body){
 const action=body.action
 if(!['houses.list','rent.list','rent.submit','rent.approve','rent.reject'].includes(action)||!validId(body.propertyId))throw error(400,'Select an API action and allowed apartment.')
 const result={action,propertyId:body.propertyId}
 if(action==='houses.list')return result
 if(action==='rent.list'||action==='rent.submit'){
  if(typeof body.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(body.month))throw error(400,'Select a month.')
  result.month=body.month
 }
 if(action==='rent.submit'){
  if(!validId(body.houseId)||typeof body.tenancyKey!=='string'||!/^[a-f0-9]{64}$/.test(body.tenancyKey)||typeof body.requestId!=='string'||!/^[-_a-zA-Z0-9]{12,100}$/.test(body.requestId)||typeof body.amount!=='number'||!Number.isFinite(body.amount)||body.amount<=0||typeof body.dateSent!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.dateSent)||typeof body.receiver!=='string'||!body.receiver.trim()||body.receiver.length>80)throw error(400,'Complete the rent entry.')
  Object.assign(result,{houseId:body.houseId,tenancyKey:body.tenancyKey,requestId:body.requestId,amount:body.amount,dateSent:body.dateSent,receiver:body.receiver.trim()})
 }
 if(action==='rent.approve'||action==='rent.reject'){
  if(!validId(body.paymentId))throw error(400,'Select a payment.')
  result.paymentId=body.paymentId
  if(action==='rent.reject'){
   if(typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>1000)throw error(400,'Enter a rejection reason.')
   result.reason=body.reason.trim()
  }else if(typeof body.neighborCollectedBy==='string'&&body.neighborCollectedBy.length<=200)result.neighborCollectedBy=body.neighborCollectedBy.trim()
 }
 return result
}
export async function rentalManager(req,env,uid,fetcher=fetch){
 try{
  if(req.method!=='POST')return reply(405,{error:'POST required.'})
  if(!uid)return reply(401,{error:'Owner sign-in required.'})
  // Limit request size including streams; no large bodies or arbitrary egress.
  if(Number(req.headers.get('content-length')||0)>32768)return reply(413,{error:'Request too large.'})
  const raw=await req.text()
  if(raw.length>32768)return reply(413,{error:'Request too large.'})
  let body
  try{body=JSON.parse(raw)}catch{return reply(400,{error:'Invalid request.'})}
  if(!body||typeof body!=='object'||Array.isArray(body))return reply(400,{error:'Invalid request.'})
  const vault=env.VAULT.getByName(uid)
  if(body.action==='disconnect'){await vault.clearRentalKey();return reply(200,{connected:false,configured:configured(env)})}
  if(!configured(env)){if(body.action==='status')return reply(200,{configured:false,connected:false});throw error(503,'Rental key encryption has not been configured.')}
  if(body.action==='connect'){
   if(typeof body.token!=='string'||!pattern.test(body.token.trim()))throw error(400,'Paste a valid Rental Manager API key.')
   const token=body.token.trim()
   const connection=validatedConnection(await remote(token,{action:'connection.check'},fetcher))
   await vault.saveRentalKey(await sealRentalKey(token,uid,env))
   return reply(200,{configured:true,...connection})
  }
  const stored=await vault.readRentalKey()
  if(!stored){
   if(body.action==='status')return reply(200,{configured:true,connected:false})
   throw error(409,'Connect a Rental Manager API key first.')
  }
  const token=await openRentalKey(stored,uid,env)
  if(body.action==='status')return reply(200,{configured:true,...validatedConnection(await remote(token,{action:'connection.check'},fetcher))})
  const data=await remote(token,requestBody(body),fetcher)
  return reply(200,data)
 }catch(e){return reply(Number.isInteger(e.status)?e.status:502,{error:e.status?e.message:'Rental Manager connection unavailable.'})}
}
