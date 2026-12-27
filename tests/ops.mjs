import assert from 'node:assert/strict'
import app from '../cloud/pages.mjs'
const host='https://assistant.deepusiva.com',email='owner@example.org'
const env={SENTRY_DSN:'https://test@o123.ingest.de.sentry.io/456',POSTHOG_KEY:'test',RESEND_API_KEY:'test'}
const token='a.'+Buffer.from(JSON.stringify({email})).toString('base64url')+'.b'
const send=(path,data,auth=true)=>app.fetch(new Request(host+'/api/'+path,{headers:{Origin:host,'X-DS':'1',Cookie:auth?'__Host-ds='+token:''},method:'POST',body:JSON.stringify(data)}),env)
let calls=[],receipt=true
globalThis.fetch=async(url,o)=>{
 if(url.endsWith('/api/status'))return Response.json({},{status:o.headers.has('Authorization')?200:401})
 if(url.endsWith('/api/config'))return Response.json({apiKey:'private',configured:true})
 calls.push([url,o])
 return Response.json(receipt?{id:'verified'}:{})
}
assert.deepEqual(await (await app.fetch(new Request(host+'/api/health'),env)).json(),{ready:true})
const draft={to:email,approved:true,action:'notify',operation:crypto.randomUUID(),text:'PRIVATE'}
assert.equal((await send('notify',draft,false)).status,401)
assert.equal((await send('notify',{...draft,approved:false})).status,400)
assert.equal((await send('notify',{...draft,to:'other@example.org'})).status,400)
assert.equal((await send('metric',{type:'error',area:'PRIVATE'})).status,400)
assert.equal(calls.length,0)
for(const [type,area] of [['error','sync'],['usage','Planner']]){
 assert.equal((await send('metric',{...draft,type,area,status:403})).status,200)
}
assert.equal(calls.length,2)
for(const value of ['PRIVATE',email,token])assert(!JSON.stringify(calls).includes(value))
assert.equal((await (await send('notify',draft)).json()).id,'verified')
assert.equal(calls.at(-1)[1].headers['Idempotency-Key'],'ds-'+draft.operation)
receipt=false
assert.equal((await send('notify',draft)).status,502)
console.log('Mock health, diagnostics privacy, recipient, confirmation, idempotency and receipt checks passed')
