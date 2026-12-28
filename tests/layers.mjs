import assert from 'node:assert/strict'
import {limiter} from '../workers/api/routes/limits.mjs'
import {archive} from '../workers/api/jobs/backup.mjs'
import {contextSlice} from '../apps/web/src/memory/index.mjs'
import {calls,allowProposals} from '../apps/web/src/orchestrator/index.mjs'
import {validated} from '../cloud/intelligence.mjs'
import {validated as shared} from '../packages/contracts/index.mjs'
assert.equal(shared,validated)
const ask='What are the tasks you can handle?'
const pair=['12:00','16:00'].map(time=>({name:'propose_task_reminder',args:{title:'Call Ravi',date:'2027-01-01',time,module:'tasks'}}))
assert.deepEqual(calls(pair,!allowProposals(ask)),[])
assert.deepEqual(calls(pair),pair)
assert.throws(()=>calls([{...pair[0],args:{...pair[0].args,approved:true}}]))
assert.throws(()=>calls([{name:'publish',args:{}}]))
const rows=[{module:'tasks',date:'2027-01-01',id:'a',title:'Ravi'},{module:'notes',date:'2026-12-31',id:'b',title:'Private note'}]
assert.deepEqual(contextSlice('tasks tomorrow',rows,rows,'2026-12-31','2027-01-01'),[rows[0]])
assert.deepEqual(contextSlice('Explain pottery',rows,rows),[])
const limit=limiter(),req=new Request('https://example.org/api/chat')
for(let i=0;i<30;i++)assert.equal(limit(req,50),undefined)
assert.equal(limit(req,100).status,429)
assert.equal(limit(req,60000),undefined)
const files=new Map()
const bucket={head:k=>files.get(k),put:(k,v)=>{files.set(k,v);return {etag:'ok'}}}
const read=async()=>({data:JSON.stringify({salt:'AA==',iv:'AA==',cipher:'AA==',extra:'secret'})})
await archive(bucket,read)
await archive(bucket,()=>assert.fail('duplicate snapshot'))
assert.equal(files.size,1)
assert(![...files.values()][0].includes('secret'))
console.log('Shared tools, read-only answers, scoped context, burst limits and encrypted archive adapter passed')

import {review,cancelReview} from '../apps/web/src/shell/index.mjs'
let controls=[]
globalThis.locked=false
globalThis.threadId='one'
globalThis.page='Chat'
globalThis.revision='v1'
globalThis.document={
 body:{append(){}},addEventListener(){},removeEventListener(){},
 createElement:tag=>{
  const el={style:{},setAttribute(){},append(){},remove(){},querySelector:()=>({focus(){}})}
  if(tag==='button')controls.push(el)
  return el
 }
}
let pending=review('Share records?')
assert.equal(await review('Duplicate'),false)
controls[1].onclick()
assert.equal(await pending,false)
pending=review('Review')
globalThis.threadId='two'
controls[2].onclick()
assert.equal(await pending,false)
pending=review('Review')
cancelReview()
assert.equal(await pending,false)
pending=review('Review')
controls.at(-2).onclick()
assert.equal(await pending,true)
console.log('Inline cancel, duplicate review, thread switch and explicit approval passed')
