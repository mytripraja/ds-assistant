import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {business} from '../cloud/business.mjs'
const db=new Map(),claims=new Set()
const box={ingest(rows){for(const x of rows)if(!db.has(x.id))db.set(x.id,x)},leads:()=>[...db.values()],claim:id=>!claims.has(id)&&claims.add(id)}
const env={VAULT:{getByName:()=>box},WA_PHONE_ID:'123',WA_MODE:'test',WA_VERIFY_TOKEN:'test',WA_STORE_KEY:'s'.repeat(32),WA_TOKEN:'sandbox',WA_APP_SECRET:'secret'}
const url='https://example.com/'
const get=route=>business(new Request(url),env,route)
const post=(route,data,sign='secret')=>{
 const body=JSON.stringify(data)
 return business(new Request(url,{method:'POST',body,headers:{'x-hub-signature-256':'sha256='+createHmac('sha256',sign).update(body).digest('hex')}}),env,route)
}
assert.equal(await (await business(new Request(url+'?hub.mode=subscribe&hub.verify_token=test&hub.challenge=0123'),env,'hook')).text(),'0123')
const msg={id:'wamid.one',from:'123456789',timestamp:Math.floor(Date.now()/1000),text:{body:'private quote'}}
const hook={object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'123'},messages:[msg]}}]}]}
assert.equal((await post('hook',hook,'invalid')).status,403)
for(let i=0;i<2;i++)assert.equal((await post('hook',hook)).status,200)
assert.equal(db.size,1)
assert(!JSON.stringify([...db.values()]).includes('private quote'))
const {leads,test}=await (await get('leads')).json()
assert.equal(leads[0].text,msg.text.body)
const q={lead:leads[0].id,test,to:msg.from,text:'Thanks',operation:crypto.randomUUID()}
let sent=0
global.fetch=async()=>{sent++;return Response.json({messages:[{id:'wamid.sent'}],contacts:[{wa_id:msg.from}]})}
assert.equal((await post('leads',q)).status,400)
q.approved=true
assert.equal((await post('leads',{...q,to:'wrong'})).status,409)
assert.equal(sent,0)
assert.equal((await (await post('leads',q)).json()).id,'wamid.sent')
assert.equal((await post('leads',q)).status,409)
assert.equal(sent,1)
console.log('Test / Sandbox: webhook challenge, HMAC, encrypted dedup, recipient, approval and replay passed')
