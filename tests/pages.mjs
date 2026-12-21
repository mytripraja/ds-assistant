import assert from 'node:assert/strict'
import pages from '../cloud/pages.mjs'
const host='https://assistant.deepusiva.com'
let calls=0
globalThis.fetch=async (url,options)=>{
 calls++
 assert.equal(url,'https://ds-assistant-web.mytripraja.workers.dev/api/chat')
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
