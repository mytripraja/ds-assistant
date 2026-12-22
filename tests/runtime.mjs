import {build} from 'esbuild'
const result=await build({stdin:{resolveDir:process.cwd(),contents:`
 import pages from "./cloud/pages.mjs"
 import {ask,transcribe} from './cloud/auth.mjs'
 export default {async test(){
 const origin='https://assistant.deepusiva.com'
 const call=(action,cookie='',body={})=>pages.fetch(new Request(origin+'/api/meta/'+action,{method:'POST',headers:{Origin:origin,'X-DS':'1',Cookie:'__Host-ds=owner; '+cookie},body:JSON.stringify(body)}),{META_APP_SECRET:'test'})
 const start=await call('start')
 const state=new URL((await start.json()).url).searchParams.get('state')
 const finish=await call('finish',start.headers.get('Set-Cookie').split(';')[0],{state,code:'demo'})
 if(!finish.ok)throw Error(await finish.text())
 const grant=finish.headers.getAll('Set-Cookie').find(x=>x.startsWith('__Host-dsmgrant=')).split(';')[0]
 for(const service of ['Facebook','Instagram','MetaAds','WhatsApp']){
  const res=await pages.fetch(new Request(origin+'/api/services/'+service,{headers:{'X-DS':'1',Cookie:'__Host-ds=owner; '+grant}}),{META_APP_SECRET:'test',WHATSAPP_TOKEN:'test',WHATSAPP_PHONE_ID:'456'})
  if(!res.ok||!(await res.json()).rows.length)throw Error(service+' preview failed')
 }
 const audio=new Request('https://test.local/api/speech',{method:'POST',headers:{'Content-Type':'audio/webm'},body:new Uint8Array(1500)})
 if(await transcribe(audio,{GROQ_API_KEY:'dummy'})!=='Speech OK')throw Error('Speech request failed')
 const answers=[]
 for(const name of ['Gemini','Groq']){
 try{answers.push(await ask(name,'test',{GEMINI_API_KEY:'dummy',GROQ_API_KEY:'dummy'}))}
 catch(e){answers.push(e.message)}
 }
 if(answers.join()!=="Gemini OK,Groq OK")throw Error(answers.join())
 }}`},bundle:true,format:'esm',write:false})
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
const dir=mkdtempSync(join(tmpdir(),'ds-test-'))
try{
 writeFileSync(join(dir,'test.js'),result.outputFiles[0].text)
 writeFileSync(join(dir,'mock.js'),`export default {async fetch(req){
 if(req.url.endsWith('/oauth/access_token'))return Response.json({access_token:'test'})
 if(req.url.includes('/me/accounts?'))return Response.json({data:[{id:'123',access_token:'page'}]})
 if(req.url.includes('/me/adaccounts?'))return Response.json({data:[{name:'Demo',id:'act_123'}]})
 if(req.url.includes('/act_123/insights?'))return Response.json({data:[]})
 if(req.url.includes('/123/conversations?'))return Response.json({data:[{updated_time:'today'}]})
 if(req.url.includes('/456?'))return Response.json({display_phone_number:'456'})
 if(req.url.endsWith('/audio/transcriptions')){
 const form=await req.formData()
 if(form.get('file').size!==1500)throw Error('Missing clip')
 return Response.json({text:'Speech OK'})
 }
 const gem=new URL(req.url).hostname==='generativelanguage.googleapis.com'
 return Response.json(gem?{candidates:[{content:{parts:[{text:'Gemini OK'}]}}]}:{choices:[{message:{content:'Groq OK'}}]})
 }}`)
 writeFileSync(join(dir,'test.capnp'),`using Workerd = import "/workerd/workerd.capnp";
 const config :Workerd.Config = (services = [
 (name="test",worker=(compatibilityDate="2025-09-01",modules=[(name="test.js",esModule=embed "test.js")],globalOutbound="mock")),
 (name="mock",worker=(compatibilityDate="2025-09-01",modules=[(name="mock.js",esModule=embed "mock.js")]))
 ]);`)
 execFileSync(process.cwd()+'/node_modules/.bin/workerd',['test','test.capnp'],{cwd:dir,env:{...process.env,PWD:dir},stdio:'inherit'})
}finally{rmSync(dir,{recursive:true})}
