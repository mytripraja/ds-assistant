import assert from 'node:assert/strict'
import pages from '../cloud/pages.mjs'
const host='https://assistant.deepusiva.com'
let calls=0
globalThis.fetch=async (url,options)=>{
 calls++
 assert.equal(url,'https://ds-assistant.mytripraja.workers.dev/api/chat')
 assert.equal(options.headers.get('Authorization'),'Bearer test')
 assert.equal(options.headers.get('Origin'),new URL(url).origin)
 assert.equal(options.headers.has('Cookie'),false)
 return Response.json({ok:true})
}
for(const origin of ['https://example.com',host]){
 const req=new Request(host+'/api/chat',{method:'POST',headers:{Origin:origin,Authorization:'Bearer test',Cookie:'test=1'},body:'{}'})
 assert.equal((await pages.fetch(req)).status,origin===host?200:403)
}
assert.equal(calls,1)
const token='a.'+Buffer.from(JSON.stringify({email:'owner@example.org',exp:1800000000})).toString('base64url')+'.b'
globalThis.fetch=async(url,{headers})=>{
 assert.equal(url,'https://ds-assistant.mytripraja.workers.dev/api/status')
 return headers.get('Authorization')==='Bearer '+token?Response.json({ai:true}):Response.json({error:'denied'},{status:401})
}
const session=(method,auth)=>pages.fetch(new Request(host+'/api/session',{method,headers:{Origin:host,'X-DS':'1',Authorization:'Bearer '+auth}}))
assert.equal((await session('POST','invalid')).headers.get('set-cookie'),null)
const cookie=(await session('POST',token)).headers.get('set-cookie')
assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/)
const status=await pages.fetch(new Request(host+'/api/status',{headers:{Cookie:cookie.split(';')[0],'X-DS':'1'}}))
assert.equal((await status.json()).email,'owner@example.org')
assert.match((await session('DELETE',token)).headers.get('set-cookie'),/Max-Age=0/)
console.log('Verified Google session handoff, rejection and sign-out')
let permit=false, access=0
globalThis.fetch=async(url,opts)=>{
 if(url.endsWith('/api/status'))return Response.json({}, {status:permit?200:401})
 access++
 assert.equal(url,'https://api.notion.com/v1/search')
 assert.equal(opts.headers.Authorization,'Bearer notion-secret')
 return Response.json({results:[{properties:{Name:{type:'title',title:[{plain_text:'Example'}]}}}]})
}
const preview=env=>pages.fetch(new Request(host+'/api/services/Notion',{headers:{'X-DS':'1',Cookie:'__Host-ds='+token}}),env)
assert.equal((await preview({NOTION_TOKEN:'notion-secret'})).status,401)
assert.equal(access,0)
permit=true
assert.equal((await preview({})).status,503)
assert.deepEqual(await (await preview({NOTION_TOKEN:'notion-secret'})).json(),{rows:['Example']})
assert.equal(access,1)
const whatsapp=()=>pages.fetch(new Request(host+'/api/services/WhatsApp',{headers:{'X-DS':'1',Cookie:'__Host-ds='+token}}),{WHATSAPP_PHONE_ID:'123',WHATSAPP_TOKEN:' Bearer dummy-secret '})
let metaResponse
globalThis.fetch=async(url,opts)=>{
 if(url.endsWith('/api/status'))return Response.json({ok:true})
 assert.equal(opts.headers.Authorization,'Bearer dummy-secret')
 return metaResponse
}
for(const [code,match] of [[190,/Token rejected/],[100,/Phone Number ID/],[10,/permission/],[4,/limit/]]){
 metaResponse=Response.json({error:{code,message:'dummy-secret'}},{status:400})
 const data=await (await whatsapp()).json()
 assert.match(data.error,match)
 assert.doesNotMatch(data.error,/dummy-secret/)
}
metaResponse=Response.json({display_phone_number:'123'})
assert.deepEqual(await (await whatsapp()).json(),{rows:['123']})
metaResponse=new Response('unreadable')
assert.match((await (await whatsapp()).json()).error,/invalid data/)
metaResponse=new Response(null,{status:302})
assert.match((await (await whatsapp()).json()).error,/redirected/)

const postEnv={POSTIZ_API_URL:'https://social.test/api/public/v1',POSTIZ_API_KEY:'fake'}
const sendPost=body=>pages.fetch(new Request(host+'/api/social',{method:'POST',headers:{Origin:host,'X-DS':'1',Authorization:'Bearer test'},body:JSON.stringify(body)}),postEnv)
for(const identifier of ['facebook','instagram','x','reddit']){
 let received
 globalThis.fetch=async(url,options)=>{
  if(url.endsWith('/api/status'))return Response.json({sync:true})
  if(url.endsWith('/api/claim'))return Response.json(JSON.parse(options.body))
  assert.equal(options.headers.Authorization,'fake')
  if(url.endsWith('/integrations'))return Response.json([{identifier,id:'one',name:'Testing'}])
  if(options.method==='DELETE')return new Response(null,{status:204})
  received=JSON.parse(options.body)
  return Response.json([{postId:'example'}])
 }
 assert.equal((await sendPost({action:"schedule"})).status,400)
 assert.equal(received,undefined)
 assert.equal((await sendPost({approved:true,operation:crypto.randomUUID(),action:'schedule',date:new Date(Date.now()+600000).toISOString(),text:'Test',channel:'one',title:'test',community:'Test',mediaId:'example',mediaUrl:'https://media.test/a.jpg'})).status,200)
 assert.equal(received.posts[0].settings.__type,identifier)
 assert.equal(received.type,'schedule')
 assert.equal((await sendPost({approved:true,operation:crypto.randomUUID(),action:'cancel',id:'example'})).status,200)
}
for(const method of ['GET','POST']){
 globalThis.fetch=async(url,opts)=>{
  assert.equal(opts.redirect,'manual')
  assert.equal(new URL(url).search,'?hub.challenge=123')
  assert.equal(opts.headers['x-hub-signature-256'],'sandbox')
  if(method==='GET')assert.equal(opts.body,undefined)
  return new Response('{}',{status:403})
 }
 assert.equal((await pages.fetch(new Request(host+'/api/whatsapp/webhook?hub.challenge=123',{method,headers:{'x-hub-signature-256':'sandbox'}}),{})).status,403)
}
