import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const source=readFileSync('dist/cloud.js','utf8')
const events=[]
let status=200
const ctx=vm.createContext({
 edgeHost:true,ownerExpires:Date.now()-1,localStorage:{dsTrustedOwner:'owner'},
 sessionStorage:{removeItem(){}},locked:true,
 renewOwner:async()=>{events.push('renew');return true},
 fetch:async(_,opts)=>{events.push(opts.method);return Response.json({},{status})}
})
vm.runInContext(source.slice(source.indexOf('async function api('),source.indexOf('function statusText(')),ctx)
await ctx.api('meta/start','POST',{})
assert.deepEqual(events,['renew','POST'])
status=401
await assert.rejects(ctx.api('meta/start','POST',{}))
assert.deepEqual(events,['renew','POST','POST'])
console.log('Refresh before write and no replay passed')
