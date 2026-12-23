import {DurableObject} from 'cloudflare:workers'
import {transcribe,ChatError,verifyOwner,ownerAddress,ask,webKey} from './auth.mjs'
import site from './worker.mjs'
export class Vault extends DurableObject{
 constructor(ctx,env){
  super(ctx,env)
  this.sql=ctx.storage.sql
  this.sql.exec('CREATE TABLE IF NOT EXISTS chunks (i INTEGER PRIMARY KEY, tag TEXT, content TEXT)')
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
export default {async fetch(req,env){
 const u=new URL(req.url)
 if(u.pathname==='/')return env.ASSETS.fetch(new URL('/index.html',u))
 if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(req)
 if(u.pathname==='/api/config')return reply(200,{apiKey:webKey(env.FIREBASE_WEB_KEY),configured:!!ownerAddress(env.OWNER_EMAIL)})
 if(req.headers.get('X-DS')!=='1'||(req.method!=='GET'&&req.headers.get('Origin')!==u.origin))return reply(403,{error:'Invalid origin'})
 const {uid,code}=await verifyOwner(req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1],env.OWNER_EMAIL)
 if(!uid)return reply(code==='verification_unavailable'?503:401,{code,error:'Sign in with the owner Google account in Devices.'})
 if(u.pathname==='/api/status')return reply(200,{sync:true,ai:!!(env.GEMINI_API_KEY||env.GROQ_API_KEY)})
 if(u.pathname==='/api/speech'&&req.method==='POST'){
  try{return reply(200,{text:await transcribe(req,env)})}
  catch(e){return e instanceof ChatError?reply(e.status,{error:e.message}):reply(502,{error:'Speech service unreachable. Try offline dictation.'})}
 }
 if(u.pathname==='/api/chat'&&req.method==='POST'){
  try{
   const {provider,message,stream}=await req.json()
   const answer=await ask(provider,message,env,fetch,stream===true)
   return typeof answer==='string'?reply(200,{answer}):new Response(answer,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store, no-transform'}})
  }catch(e){return e instanceof ChatError?reply(e.status,{error:e.message}):reply(502,{error:'DS could not reach the AI service. Try again later.'})}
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
