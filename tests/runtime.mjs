import {build} from 'esbuild'
const result=await build({stdin:{resolveDir:process.cwd(),contents:`
 import {ask} from './cloud/auth.mjs'
 export default {async test(){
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
 writeFileSync(join(dir,'mock.js'),`export default {fetch(req){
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
