import {SignJWT} from 'jose'

const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export async function vapid(){
 const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 return {privateKey:await crypto.subtle.exportKey('jwk',keys.privateKey),publicKey:encode(await crypto.subtle.exportKey('raw',keys.publicKey))}
}
export function validEndpoint(endpoint){
 if(typeof endpoint!=='string'||endpoint.length>4096)return false
 try{
  const u=new URL(endpoint)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)$/.test(u.hostname)
 }catch{return false}
}
export async function ping(keys,endpoint,send=fetch){
 if(!validEndpoint(endpoint))return 410
 const jwt=await new SignJWT({}).setProtectedHeader({alg:'ES256',typ:'JWT'}).setSubject('https://assistant.deepusiva.com').setAudience(new URL(endpoint).origin).setExpirationTime('1h').sign(keys.privateKey)
 const response=await send(endpoint,{method:'POST',headers:{Authorization:'vapid t='+jwt+', k='+keys.publicKey,TTL:'600',Urgency:'high'},body:new Uint8Array(),redirect:'error',signal:AbortSignal.timeout(10000)})
 return response.status
}
