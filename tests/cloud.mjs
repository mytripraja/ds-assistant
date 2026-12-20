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
function device(owner,base){
 const context={crypto,Date,Uint8Array,TextEncoder,TextDecoder,atob,btoa,locked:false,location:{origin:'https://daybook-desk-4821.silkypaste1024.chatgpt.site'},localStorage:{syncMode:'yes'},data:[],document:{},window:{addEventListener(){}},clearTimeout(){},setTimeout(){},persist(){},syncMeals(){},page:'Chat',newRecords(){},URL,console,
 fetch:(path,opts)=>server.fetch(new Request('https://ds.test'+path,{...opts,headers:{...opts.headers,'oai-authenticated-user-id':owner,'Origin':'https://ds.test'}}),env)}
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
