import {owner,ask} from '../cloud/auth.mjs'
import {SignJWT,generateKeyPair} from 'jose'
import assert from 'node:assert/strict'
const {privateKey,publicKey}=await generateKeyPair('RS256')
const email='owner@example.com',project='ds-assistant-e0cda'
const token=await new SignJWT({email,email_verified:true,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'google.com'}})
.setProtectedHeader({alg:'RS256'}).setSubject('test').setIssuedAt().setIssuer('https://securetoken.google.com/'+project).setAudience(project).setExpirationTime('1m').sign(privateKey)
assert.equal(await owner(token,email,publicKey),'test')
for(const other of [undefined,'other@example.com'])assert.equal(await owner(token,other,publicKey),null)
assert.equal(await owner('broken',email,publicKey),null)
for(const name of ['Gemini','Groq']){
 let calls=0
 const result=await ask(name,'hello',{GEMINI_API_KEY:'fake',GROQ_API_KEY:'fake'},async(url,req)=>{
  calls++
  assert.equal(new URL(url).hostname,name==='Groq'?'api.groq.com':'generativelanguage.googleapis.com')
  assert.ok(req.body.includes('hello'))
  if(name==='Groq'){const data=JSON.parse(req.body);assert.equal(data.model,'openai/gpt-oss-120b');assert.ok(data.max_completion_tokens>0)}
  return Response.json({choices:[{message:{content:'ok'}}],candidates:[{content:{parts:[{text:'ok'}]}}]})
 })
 assert.equal(result,'ok');assert.equal(calls,1)
}
console.log('Owner access and provider routing passed')
import fs from 'node:fs'
import vm from 'node:vm'
for(const [origin,expected] of [['https://assistant.deepusiva.com',true],['https://ds-assistant.mytripraja.workers.dev',true],['https://ds.deepusiva.com',false],['https://assistant.deepusiva.com.example.org',false]]){
 const code=fs.readFileSync('dist/cloud.js','utf8')
 assert.equal(vm.runInNewContext(code+'\nedgeHost',{location:{origin},window:{addEventListener(){}},localStorage:{}}),expected)
}
import {webKey} from '../cloud/auth.mjs'
const fake='AIza'+'A'.repeat(35)
assert.equal(webKey(JSON.stringify({vars:{FIREBASE_WEB_KEY:fake}})),fake)
assert.equal(webKey(fake+' '+fake),'')
assert.equal(webKey('other-key'),'')
import {verifyOwner} from '../cloud/auth.mjs'
assert.equal((await verifyOwner(token,'other@example.org',publicKey)).code,'wrong_account')
assert.equal((await verifyOwner(token,'"owner@example.com"',publicKey)).code,'owner_setup')
assert.equal((await verifyOwner(token,' OWNER@example.com ',publicKey)).uid,'test')
assert.equal((await verifyOwner('broken',email,publicKey)).code,'invalid_token')
for(const [status,reason,expected] of [[400,'API_KEY_INVALID',/rejected the key/],[403,'DENIED',/denied access/],[404,'',/model unavailable/],[429,'',/quota/],[503,'',/service error/]]){
 await assert.rejects(ask('Gemini','hello',{GEMINI_API_KEY:' fake '},async(url,req)=>{
  assert.ok(url.endsWith('/gemini-3.5-flash-lite:generateContent'))
  assert.equal(req.headers['x-goog-api-key'],'fake')
  return Response.json({error:{details:[{reason}],message:'private-content'}},{status})
 }),e=>expected.test(e.message)&&!e.message.includes('private-content'))
}
await assert.rejects(ask('Groq','test',{GROQ_API_KEY:'fake'},async(url,options)=>{
 assert.equal(options.redirect,'manual')
 return Response.redirect('https://example.org',307)
}),/redirected/)
import {transcribe} from '../cloud/auth.mjs'
for(const language of ['ta','en','auto']){
 const req=new Request('https://test.local/api/speech',{method:'POST',headers:{'Content-Type':'audio/webm;codecs=opus','X-DS-Language':language},body:new Uint8Array(1500)})
 assert.equal(await transcribe(req,{GROQ_API_KEY:'fake'},async(url,options)=>{
  assert.equal(url,'https://api.groq.com/openai/v1/audio/transcriptions')
  assert.equal(options.body.get('language'),'en')
  assert.match(options.body.get('prompt'),/DS Assistant/)
  assert.equal(options.body.get('temperature'),'0')
  assert.equal(options.body.get('model'),'whisper-large-v3')
  assert.equal(options.body.get('file').size,1500)
  assert.equal(options.redirect,'manual')
  return Response.json({text:'Hello, how are you?'})
 }),'Hello, how are you?')
}
for(const provider of ['Groq','Gemini']){
 const stream=await ask(provider,'hello',{GROQ_API_KEY:'fake',GEMINI_API_KEY:'fake'},async(url,options)=>{
  if(provider==='Gemini')assert.match(url,/streamGenerateContent/)
  else assert.equal(JSON.parse(options.body).stream,true)
  const raw=['DS ','ready'].map(text=>'data: '+JSON.stringify(provider==='Gemini'?{candidates:[{content:{parts:[{text}]}}]}:{choices:[{delta:{content:text}}]})+'\n\n').join('')+'data: [DONE]\n\n'
  return new Response(new ReadableStream({start(c){for(const b of new TextEncoder().encode(raw))c.enqueue(Uint8Array.of(b));c.close()}}),{headers:{'Content-Type':'text/event-stream'}})
 },true)
 assert.deepEqual((await new Response(stream).text()).trim().split('\n').map(x=>JSON.parse(x)),[{text:'DS '},{text:'ready'},{done:true}])
}
const voiceReq=new Request('https://test.local/api/speech',{method:'POST',headers:{'Content-Type':'audio/webm','X-DS-Vocabulary':encodeURIComponent('DS, MyTripRaja, Panchayat, Testword')},body:new Uint8Array(1500)})
await assert.rejects(transcribe(voiceReq,{GROQ_API_KEY:'test'},async(url,{body})=>{
 assert.match(body.get('prompt'),/MyTripRaja, Panchayat, Testword/)
 return new Response(null,{status:429})
}),e=>e.status===429)
