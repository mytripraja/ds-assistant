import assert from 'node:assert/strict'
import {ask} from '../cloud/auth.mjs'
import {validated} from '../cloud/intelligence.mjs'
const env={GEMINI_API_KEY:'fake',GROQ_API_KEY:'fake'}
const name='propose_task_reminder'
const items=['12:00','16:00'].map(time=>({name,args:{time,title:'Call Ravi',module:'tasks',date:'2027-01-02'}}))
for(const provider of ['Gemini','Groq']){
 const gem=provider==='Gemini'
 const mock=async(_,req)=>{
  const p=JSON.parse(req.body)
  const system=gem?p.systemInstruction.parts[0].text:p.messages[0].content
  assert.match(system,/\[LIVE_CONTEXT\].*Buy milk/s)
  assert.ok(!system.includes('You cannot access accounts'))
  const names=(gem?p.tools[0].functionDeclarations:p.tools.map(t=>t.function)).map(f=>f.name)
  if(gem?p.contents[0].parts[0].text.includes('handle'):p.messages[1].content.includes('handle')){
   assert.deepEqual(names,['get_records'])
   return Response.json(gem?{candidates:[{content:{parts:[{text:'I can help.'}]}}]}:{choices:[{message:{content:'I can help.'}}]})
  }
  assert.equal(names.length,4)
  if(!gem)assert.equal(p.tool_choice,'auto')
  const chunks=gem?[{candidates:[{content:{parts:items.map(functionCall=>({functionCall}))},finishReason:'STOP'}]}]:
   [0,1].map(j=>({choices:[{delta:{tool_calls:items.map(({name,args},index)=>({index,function:{name:j?'':name,arguments:j?JSON.stringify(args).slice(8):JSON.stringify(args).slice(0,8)}}))},finish_reason:j?'tool_calls':null}]}))
  return new Response(chunks.map(c=>'data: '+JSON.stringify(c)+'\n\n').join(''),{headers:{'Content-Type':'text/event-stream'}})
 }
 const context=[{title:'Buy milk'}]
 assert.equal(await ask(provider,'What are the tasks you can handle?',env,mock,false,{context,readOnly:true}),'I can help.')
 const stream=await ask(provider,'Remind me to call Ravi tomorrow at 12 PM and 4 PM',env,mock,true,{context})
 assert.deepEqual((await new Response(stream).text()).trim().split('\n').map(x=>JSON.parse(x)),[{calls:items},{done:true}])
}
for(const change of [{date:'2027-02-30'},{time:'25:00'},{module:'passwords'},{approved:true}])assert.throws(()=>validated(name,{...items[0].args,...change}))
console.log('Gemini and Groq prompt, read-only schema, streaming tool assembly and argument validation passed')
