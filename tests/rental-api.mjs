import assert from 'node:assert/strict'
import {rentalManager,sealRentalKey,openRentalKey} from '../cloud/rental.mjs'
const token='rm_v1_'+'a'.repeat(32)+'_'+'b'.repeat(64)
let storage=null,outbound=[]
const vault={async readRentalKey(){return storage},async saveRentalKey(v){storage=v},async clearRentalKey(){storage=null}}
const env={DS_RENTAL_CREDENTIAL_ENCRYPTION_KEY:'c'.repeat(64),VAULT:{getByName(id){assert.equal(id,'owner-uid');return vault}}}
const req=body=>new Request('https://assistant.deepusiva.com/api/rental-manager',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})
async function upstream(url,init){
 assert.equal(url,'https://rent.deepusiva.com/api/v1/integration')
 assert.equal(init.headers.Authorization,'Bearer '+token)
 assert.equal(init.redirect,'error')
 const body=JSON.parse(init.body);outbound.push(body)
 if(body.action==='connection.check')return Response.json({ok:true,keyId:'abc',scopes:['rent:read','rent:submit'],propertyIds:['B'],expiresAt:null})
 if(body.action==='rent.list')return Response.json({propertyId:'B',month:body.month,payments:[{amount:1000}],balances:[]})
 return Response.json({error:'Missing scope'},{status:403})
}
const call=(body,condition=env,uid='owner-uid',fetcher=upstream)=>rentalManager(req(body),condition,uid,fetcher)
let r=await call({action:'status'})
assert.deepEqual(await r.json(),{configured:true,connected:false})
assert.equal((await call({action:'connect',token},env,null)).status,401)
assert.equal((await call({action:'connect',token:'invalid'})).status,400)
assert.equal((await call({action:'connect',token},{...env,DS_RENTAL_CREDENTIAL_ENCRYPTION_KEY:''})).status,503)
r=await call({action:'connect',token})
assert.equal(r.status,200)
assert.equal((await r.json()).connected,true)
assert.ok(storage&&!JSON.stringify(storage).includes(token))
assert.equal(await openRentalKey(storage,'owner-uid',env),token)
await assert.rejects(openRentalKey(storage,'different-owner',env))
const sealed=await sealRentalKey(token,'owner-uid',env)
assert.notEqual(sealed.iv,storage.iv)
r=await call({action:'rent.list',propertyId:'B',month:'2027-01',url:'https://evil.invalid'})
assert.equal(r.status,200)
assert.deepEqual(outbound.at(-1),{action:'rent.list',propertyId:'B',month:'2027-01'})
assert.equal((await call({action:'rent.approve',propertyId:'B',paymentId:'payment-1'})).status,403)
assert.equal((await call({action:'arbitrary-fetch',url:'https://evil.invalid'})).status,400)
r=await call({action:'status'},env,'owner-uid',async()=>Response.json({error:'Revoked'},{status:401}))
assert.equal(r.status,403) // do not invalidate the separate DS owner session
assert.equal((await call({action:'disconnect'})).status,200)
assert.equal(storage,null)
assert.equal((await call({action:'rent.list',propertyId:'B',month:'2027-01'})).status,409)
console.log('Rental API connection tests passed: owner check, encryption, allowlist, proxy, revoke and disconnect.')
