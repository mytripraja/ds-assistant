import assert from 'node:assert/strict'
import fs from 'node:fs'
import server from '../cloud/worker.mjs'
import vm from 'node:vm'
const map=new Map()
const env={BUCKET:{
 async get(path){return map.get(path)},
 async put(path,s,{onlyIf}){
  const old=map.get(path)
  if(onlyIf.etagMatches?old?.etag!==onlyIf.etagMatches:old)return null
  const obj={etag:crypto.randomUUID(),json:async()=>JSON.parse(s)}
  map.set(path,obj);return obj
 }
}}
function device(owner,base,chat=false){
 const context={crypto,Date,Uint8Array,TextEncoder,TextDecoder,atob,btoa,locked:false,location:{origin:'https://daybook-desk-4821.silkypaste1024.chatgpt.site'},localStorage:{syncMode:'yes'},data:[],document:{},window:{addEventListener(){}},clearTimeout(){},setTimeout(){},persist(){},syncMeals(){},page:'Chat',URL,console,
 fetch:(path,opts)=>server.fetch(new Request('https://ds.test'+path,{...opts,headers:{...opts.headers,'oai-authenticated-user-id':owner,'Origin':'https://ds.test'}}),env)}
 if(chat)Object.assign(context,{turns:[],listener:null,chatBusy:false,page:'Today',render(){},location:{...context.location,hostname:'assistant.deepusiva.com'}})
 const transfer=fs.readFileSync('dist/connect.js','utf8');vm.runInNewContext(transfer.slice(transfer.indexOf('function newRecords'),transfer.indexOf('async function mergeDevice')),context)
 vm.runInNewContext(fs.readFileSync('dist/cloud.js','utf8')+';globalThis.state=()=>cloudStatus;',context)
 context.openSnapshot([],base)
 return context
}
const base=await crypto.subtle.importKey('raw',crypto.getRandomValues(new Uint8Array(32)),'PBKDF2',false,['deriveKey'])
const pc=device('owner',base),phone=device('owner',base)
const id=crypto.randomUUID()
pc.data.push({id,title:'private sample',kind:'Task',date:'2026-12-01'},{id:crypto.randomUUID(),title:'secret',kind:'Note',expires:1234})
pc.markChanges();await pc.syncNow();assert.match(pc.state(),/Synced/)
const original=map.get('vaults/owner.json')
assert(!JSON.stringify(await original.json()).includes('private sample'))
await phone.syncNow();assert.equal(phone.data.length,1)
phone.data[0].done=true;phone.markChanges();await phone.syncNow()
await pc.syncNow();assert.equal(pc.data[0].done,true)
pc.data=[];pc.markChanges();await pc.syncNow();await phone.syncNow()
assert.equal(phone.data.length,0)
const res=await pc.fetch('/api/vault',{method:'PUT',headers:{'X-DS':'1'},body:JSON.stringify({etag:original.etag,payload:await original.json()})})
assert.equal(res.status,409)
const other=device('different',base);await other.syncNow();assert.equal(other.data.length,0)
const bad=device('owner',await crypto.subtle.importKey('raw',crypto.getRandomValues(new Uint8Array(32)),'PBKDF2',false,['deriveKey']))
await bad.syncNow();assert.match(bad.state(),/differ/)
assert.equal((await server.fetch(new Request('https://ds.test/api/vault'),env)).status,401)
console.log('Two-device, privacy, deletion, conflict and authentication tests passed')

// Same encrypted backend with the hosted chat enabled on two devices.
const a=device('chat',base,true),b=device('chat',base,true)
a.turns.push({role:'user',content:'secret renewal'},{role:'assistant',content:'Name?',work:{month:'2027-01'}})
await a.syncNow()
assert(!JSON.stringify(await map.get('vaults/chat.json').json()).includes('secret renewal'))
await b.syncNow()
assert.equal(b.turns[1].work.month,'2027-01')
const first=a.turns[0].id
a.turns.push({role:'user',content:'A'})
b.turns.push({role:'user',content:'B'})
a.turns[0].content='new version'
await a.syncNow();await b.syncNow();await a.syncNow()
for(const d of [a,b]){
 assert.equal(d.turns.length,4)
 assert.equal(d.turns.find(x=>x.id===first).content,'new version')
 assert.equal(new Set(d.turns.map(x=>x.id)).size,4)
}
b.turns=[];await b.syncNow();await a.syncNow()
assert.equal(a.turns.length,0)
console.log('Encrypted chat edits, message merge, slots and tombstones passed')

const source=device('month',base),target=device('month',base)
const renewal={id:crypto.randomUUID(),kind:'Task',title:'Renew example.org',date:'',workMonth:'2027-01',section:'Domains'}
source.data.push(renewal)
await source.syncNow()
await target.syncNow()
assert.equal(target.data[0]?.workMonth,'2027-01')
assert.equal(target.data[0].date,'')
target.data[0].date='2027-01-12'
await target.syncNow()
await source.syncNow()
assert.equal(source.data[0].date,'2027-01-12')
console.log('Month-only renewal and subsequent date edit synced')
assert.throws(()=>source.validateVaultRows([{...renewal,title:'private',extra:{bad:true}}]),/record #1 · unsupported nested field/)
assert.throws(()=>source.validateVaultRows([{...renewal,id:'bad'}]),/invalid ID/)
assert.throws(()=>source.validateVaultRows([{...renewal,date:'undecided'}]),/invalid date/)
assert.throws(()=>source.validateVaultRows([{...renewal,audio:'local'}]),/device-only/)
