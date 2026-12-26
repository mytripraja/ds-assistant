import assert from 'node:assert/strict'
import {vapid,validEndpoint,ping} from '../cloud/push.mjs'
import fs from 'node:fs'
import vm from 'node:vm'
const endpoint='https://fcm.googleapis.com/fcm/send/example'
assert(validEndpoint(endpoint))
assert(!validEndpoint('https://fcm.googleapis.com.other.example/fcm/send'))
const stored=new Map()
let alarmAt,pings=0
const storage={get:k=>stored.get(k),put:(k,v)=>stored.set(k,v),delete:k=>stored.delete(k),setAlarm:t=>alarmAt=t,deleteAlarm:()=>alarmAt=null}
const fake=async (url,opts)=>{
 assert.equal(url,endpoint)
 assert.match(opts.headers.Authorization,/^vapid t=.+, k=.+/)
 assert.equal(opts.body.length,0)
 pings++
 return {status:201}
}
const source=fs.readFileSync('cloud/edge.mjs','utf8')
const obj=vm.runInNewContext('({'+source.slice(source.indexOf(' async push('),source.indexOf(' read(){')).replace(' async alarm()',',async alarm()')+'})',{vapid,validEndpoint,ping:(k,e)=>ping(k,e,fake),Date})
obj.ctx={storage,blockConcurrencyWhile:f=>f()}
obj.sql={exec:()=>({toArray:()=>[{tag:'latest'}]})}
const key=await obj.push({action:'key'})
assert.equal(key.publicKey,(await obj.push({action:'key'})).publicKey)
await obj.push({action:'subscribe',endpoint})
const due=Date.now()+60000
await obj.push({action:'schedule',times:[due,due],etag:'latest'})
assert.equal(alarmAt,due)
await obj.push({action:'schedule',times:[due+2000],etag:'latest'})
assert.equal(alarmAt,due+2000)
assert((await obj.push({action:'schedule',times:[],etag:'stale'})).error)
stored.set('times',[Date.now()-5,due])
await obj.alarm();await obj.alarm()
assert.equal(pings,1)
assert.equal(alarmAt,due)
await obj.push({action:'remove',endpoint})
assert.equal(alarmAt,null)
console.log('VAPID, replacement, stale schedule protection, delivery and removal passed')
