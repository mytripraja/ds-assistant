import assert from 'node:assert/strict'
import {advertising} from '../cloud/channels.mjs'
import worker from '../cloud/pages.mjs'
import {createHmac} from 'node:crypto'
const db=new Map()
const env={INBOX:{getByName:()=>({leads:()=>[...db.values()],ingest:rows=>rows.forEach(x=>db.set(x.id,x))})},WHATSAPP_PHONE_ID:'123',META_APP_SECRET:'test',WHATSAPP_TOKEN:'mock'}
global.fetch=async url=>{
 assert(url.endsWith('/api/status'))
 return Response.json({})
}
const call=(path,body,method=body?'POST':'GET')=>worker.fetch(new Request('https://assistant.deepusiva.com/api/'+path,{method,headers:{Cookie:'__Host-ds=owner','X-DS':'1',Origin:'https://assistant.deepusiva.com','x-hub-signature-256':'sha256='+createHmac('sha256','test').update(body||'').digest('hex')},body}),env)
const {verify}=await (await call('meta/verification','{}')).json()
assert.equal(verify.length,64)
assert.equal(await (await call('whatsapp/webhook?hub.mode=subscribe&hub.verify_token='+verify+'&hub.challenge=123')).text(),'123')
const raw=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'123'},messages:[{id:'msg',from:'123456789',timestamp:Math.floor(Date.now()/1000),text:{body:'test inbox'}}]}}]}]})
assert.equal((await call('whatsapp/webhook',raw)).status,200)
assert.equal((await (await call('leads')).json()).leads[0].text,'test inbox')
const set={id:'3',daily_budget:5000}
let granted=false,status='PAUSED',writes=0
const query=async path=>{
 if(path.startsWith('me/permissions'))return {data:granted?[{permission:'ads_management',status:'granted'}]:[]}
 if(path.startsWith('me/adaccounts'))return {data:[{id:'act_1'}]}
 if(path.startsWith('act_1/ads?'))return {data:[{id:'2',status,adset_id:'3'}]}
 if(path.startsWith('act_1/adsets?'))return {data:[set]}
 if(path.startsWith('act_1/adcreatives?'))return {data:[{id:'4'}]}
 return {id:'2',status}
}
const claim=new Set()
const submit=q=>advertising({json:()=>q},query,graphReply,id=>!claim.has(id)&&claim.add(id),async(path,v)=>{writes++;status=v.status;return {id:'2',success:true}})
function graphReply(body,status=200){return {body,status}}
const q={account:'act_1',action:'create',name:'Test',set:'3',creative:'4',snapshot:JSON.stringify(set),operation:crypto.randomUUID()}
assert.equal((await submit(q)).status,403)
granted=true
assert.equal((await submit(q)).status,403)
assert.equal(writes,0)
q.approved=true
assert.equal((await submit(q)).body.status,'PAUSED')
assert.equal((await submit(q)).status,409)
const run={...q,action:'ACTIVE',before:'PAUSED',ad:'2',operation:crypto.randomUUID()}
assert.equal((await submit(run)).body.status,'ACTIVE')
assert.equal((await submit({...run,action:'PAUSED',before:'ACTIVE',operation:crypto.randomUUID()})).body.status,'PAUSED')
assert.equal(writes,3)
console.log('Sandbox Pages webhook, ad permissions, confirmation, creation, start, pause and replay passed')
for(const [fields,state] of [[[],'Messages disabled'],[[{name:'messages'}],'Subscribed']]){
 global.fetch=async url=>url.endsWith('/api/status')?Response.json({}):Response.json({data:[{object:'whatsapp_business_account',active:true,fields,callback_url:'https://assistant.deepusiva.com/api/whatsapp/webhook'}]})
 assert.deepEqual(await (await call('meta/subscription','{}')).json(),{state})
}
