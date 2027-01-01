import {archive} from '../workers/api/jobs/backup.mjs'
import {limiter} from '../workers/api/routes/limits.mjs'
const limit=limiter()
import {business} from './business.mjs'
import {vapid,validEndpoint,ping} from './push.mjs'
import {DurableObject} from 'cloudflare:workers'
import {transcribe,ChatError,verifyOwner,ownerAddress,ask,webKey} from './auth.mjs'
import site from './worker.mjs'
import {rentalManager} from './rental.mjs'
export class Vault extends DurableObject{
 constructor(ctx,env){
  super(ctx,env)
  this.sql=ctx.storage.sql
  this.sql.exec('CREATE TABLE IF NOT EXISTS chunks (i INTEGER PRIMARY KEY, tag TEXT, content TEXT)')
 }
 // Encrypted server-only credential, separate from user vault data.
 async readRentalKey(){return await this.ctx.storage.get('rm-api-credential-v1')||null}
 async saveRentalKey(encrypted){await this.ctx.storage.put('rm-api-credential-v1',encrypted)}
 async clearRentalKey(){await this.ctx.storage.delete('rm-api-credential-v1')}
 claim(id){
  this.sql.exec('CREATE TABLE IF NOT EXISTS claims (id TEXT PRIMARY KEY)')
  return this.sql.exec('INSERT OR IGNORE INTO claims VALUES (?) RETURNING id',id).toArray().length===1
 }
 ingest(rows){
  this.sql.exec('CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY, body TEXT, received INTEGER)')
  for(const {id,body} of rows)this.sql.exec('INSERT OR IGNORE INTO leads VALUES (?,?,?)',id,body,Date.now())
 }
 leads(){
  this.ingest([])
  return this.sql.exec('SELECT id,body FROM leads ORDER BY received DESC LIMIT 100').toArray()
 }
 async push({action,endpoint,etag,times}){
  const storage=this.ctx.storage
  if(action==='key'){
   return this.ctx.blockConcurrencyWhile(async()=>{
    let keys=await storage.get('vapid')
    if(!keys){keys=await vapid();await storage.put('vapid',keys)}
    return {publicKey:keys.publicKey}
   })
  }
  const endpoints=new Set(await storage.get('endpoints')||[])
  if(action==='subscribe'||action==='remove'){
   if(!validEndpoint(endpoint))return {error:'Unsupported push provider.'}
   if(action==='subscribe')endpoints.add(endpoint)
   else endpoints.delete(endpoint)
   if(endpoints.size>16)return {error:'Remove old devices first.'}
   await storage.put('endpoints',[...endpoints])
   if(!endpoints.size){await storage.deleteAlarm();await storage.delete('times');await storage.delete('retry')}
   return {ok:true}
  }
  if(action!=='schedule'||!Array.isArray(times)||times.length>4000||times.some(t=>!Number.isSafeInteger(t)))return {error:'Invalid reminder schedule.'}
  if(!endpoints.size)return {ok:true,devices:0}
  if(!etag||this.sql.exec('SELECT tag FROM chunks LIMIT 1').toArray()[0]?.tag!==etag)return {error:'Sync again to update reminders.'}
  const next=[...new Set(times.filter(t=>t>Date.now()))].sort((a,b)=>a-b)
  await storage.delete('retry')
  await storage.put('times',next)
  if(next.length)await storage.setAlarm(next[0])
  else await storage.deleteAlarm()
  return {ok:true,devices:endpoints.size,next:next[0]||null,lastFailure:await storage.get('lastPushFailure')}
 }
 async alarm(){
  const store=this.ctx.storage
  const now=Date.now(),times=await store.get('times')||[]
  const dates=times.filter(t=>t>now)
  const retry=await store.get('retry')
  const due=times.some(t=>t<=now&&now-t<=600000)
  let again
  if(due||retry){
   const keys=await store.get('vapid'),all=await store.get('endpoints')||[]
   const endpoints=due?all:all.filter(e=>retry.endpoints.includes(e))
   const result=await Promise.all(endpoints.map(endpoint=>ping(keys,endpoint).catch(()=>503)))
   if(JSON.stringify(times)!==JSON.stringify(await store.get('times')||[]))return
   const current=await store.get('endpoints')||[]
   await store.put('endpoints',current.filter(e=>![404,410].includes(result[endpoints.indexOf(e)])))
   const transient=endpoints.filter((e,i)=>result[i]>=500||result[i]===429)
   const attempt=due?1:retry.attempt+1
   if(transient.length&&attempt<=3)again={attempt,endpoints:transient,at:now+30000*attempt}
   if(result.some(status=>status<200||status>=300))await store.put('lastPushFailure',now)
  }
  if(again)await store.put('retry',again)
  else await store.delete('retry')
  await store.put('times',dates)
  const next=Math.min(dates[0]||Infinity,again?.at||Infinity)
  if(Number.isFinite(next))await store.setAlarm(next)
 }
 read(){
  const rows=this.sql.exec('SELECT * FROM chunks ORDER BY i').toArray()
  return rows.length?{etag:rows[0].tag,data:rows.map(r=>r.content).join('')}:null
 }
 write(data,expected){
  return this.ctx.storage.transactionSync(()=>{
   const tag=this.sql.exec('SELECT tag FROM chunks LIMIT 1').toArray()[0]?.tag
   if(tag!==expected)return null
   const etag=crypto.randomUUID()
   this.sql.exec('DELETE FROM chunks')
   for(let i=0;i<data.length;i+=400000)this.sql.exec('INSERT INTO chunks VALUES(?,?,?)',i,etag,data.slice(i,i+400000))
   return {etag}
  })
 }
}
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export default {
 async scheduled(event,env){
  if(env.DS_BACKUPS&&env.DS_BACKUP_UID)await archive(env.DS_BACKUPS,()=>env.VAULT.getByName(env.DS_BACKUP_UID).read(),new Date(event.scheduledTime))
 },
 async fetch(req,env){
 const limited=limit(req)
 if(limited)return limited
 const u=new URL(req.url)
 if(u.pathname==='/api/whatsapp/webhook')return business(req,env,'hook')
 if(u.pathname==='/')return env.ASSETS.fetch(new URL('/index.html',u))
 if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(req)
 if(u.pathname==='/api/config')return reply(200,{apiKey:webKey(env.FIREBASE_WEB_KEY),configured:!!ownerAddress(env.OWNER_EMAIL)})
 if(req.headers.get('X-DS')!=='1'||(req.method!=='GET'&&req.headers.get('Origin')!==u.origin))return reply(403,{error:'Invalid origin'})
 const {uid,code}=await verifyOwner(req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1],env.OWNER_EMAIL)
 if(!uid)return reply(code==='verification_unavailable'?503:401,{code,error:'Sign in with the owner Google account in Devices.'})
 if(u.pathname==='/api/leads'||u.pathname==='/api/claim')return business(req,env,u.pathname.slice(5))
 if(u.pathname==='/api/rental-manager')return rentalManager(req,env,uid)
 if(u.pathname==='/api/status')return reply(200,{sync:true,ai:!!(env.GEMINI_API_KEY||env.GROQ_API_KEY)})
 if(u.pathname==='/api/speech'&&req.method==='POST'){
  try{return reply(200,{text:await transcribe(req,env)})}
  catch(e){return e instanceof ChatError?reply(e.status,{error:e.message}):reply(502,{error:'Speech service unreachable. Try offline dictation.'})}
 }
 if(u.pathname==='/api/chat'&&req.method==='POST'){
  try{
   const {provider,message,stream,...options}=await req.json()
   const answer=await ask(provider,message,env,fetch,stream===true,options)
   if(answer.calls)return reply(200,answer)
   return typeof answer==='string'?reply(200,{answer}):new Response(answer,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store, no-transform'}})
  }catch(e){return e instanceof ChatError?reply(e.status,{error:e.message}):reply(502,{error:'DS could not reach the AI service. Try again later.'})}
 }
 if(u.pathname==='/api/push'&&req.method==='POST'){
  try{
   const result=await env.VAULT.getByName(uid).push(await req.json())
   return reply(result.error?400:200,result)
  }catch{return reply(503,{error:'Reminder service unavailable.'})}
 }
 if(u.pathname!=='/api/vault')return reply(404,{})
 const vault=env.VAULT.getByName(uid)
 const BUCKET={
  async get(){const v=await vault.read();return v&&{etag:v.etag,json:()=>JSON.parse(v.data)}},
  put:(_,data,opt)=>vault.write(data,opt.onlyIf.etagMatches)
 }
 const trusted=new Request(req)
 trusted.headers.set('oai-authenticated-user-id',uid)
 return site.fetch(trusted,{BUCKET})
}}
