import {createRemoteJWKSet,jwtVerify} from 'jose'
const project='ds-assistant-e0cda'
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))
export function ownerAddress(value){
 const email=String(value||'').trim().toLowerCase()
 return /^[^\s@<>"',;:{}=]+@[^\s@<>"',;:{}=]+\.[^\s@<>"',;:{}=]+$/.test(email)?email:''
}
export async function verifyOwner(token,email,key=keys){
 const expected=ownerAddress(email)
 if(!expected)return {code:'owner_setup'}
 if(!token)return {code:'missing_token'}
 try{
  const {payload:p}=await jwtVerify(token,key,{issuer:'https://securetoken.google.com/'+project,audience:project,algorithms:['RS256'],requiredClaims:['exp','iat','sub','auth_time']})
  const now=Date.now()/1000
  if(p.aud!==project||typeof p.sub!=='string'||!p.sub||p.sub.length>128||typeof p.auth_time!=='number'||p.iat>now+5||p.auth_time>now+5)return {code:'invalid_token'}
  if(p.firebase?.sign_in_provider!=='google.com'||p.email_verified!==true||!p.email)return {code:'unverified_google'}
  if(p.email.toLowerCase()!==expected)return {code:'wrong_account'}
  return {uid:p.sub}
 }catch(e){
  if(e.code==='ERR_JWT_EXPIRED')return {code:'expired'}
  if(['ERR_JOSE_GENERIC','ERR_JWKS_TIMEOUT'].includes(e.code)||e instanceof TypeError)return {code:'verification_unavailable'}
  return {code:'invalid_token'}
 }
}
export async function owner(...args){return (await verifyOwner(...args)).uid||null}
export async function ask(provider,message,env,send=fetch){
 const gem=provider==='Gemini'
 if(!gem&&provider!=='Groq')throw Error()
 const key=gem?env.GEMINI_API_KEY:env.GROQ_API_KEY
 if(!key||typeof message!=='string'||!message.trim()||message.length>1200)throw Error()
 const system='You are DS. Answer briefly in the requested language including Tamil or Tanglish. You cannot access accounts or take actions. Never claim that you did.'
 const url=gem?'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(env.GEMINI_MODEL||'gemini-2.5-flash')+':generateContent':'https://api.groq.com/openai/v1/chat/completions'
 const data=gem?{systemInstruction:{parts:[{text:system}]},contents:[{parts:[{text:message}]}],generationConfig:{maxOutputTokens:1200}}:{model:env.GROQ_MODEL||'llama-3.3-70b-versatile',messages:[{role:'system',content:system},{role:'user',content:message}],max_tokens:600}
 const r=await send(url,{method:'POST',redirect:'error',headers:{'content-type':'application/json',...(gem?{'x-goog-api-key':key}:{Authorization:'Bearer '+key})},body:JSON.stringify(data)})
 if(!r.ok)throw Error()
 const v=await r.json()
 const answer=gem?v.candidates?.[0]?.content?.parts?.map(x=>x.text).join(''):v.choices?.[0]?.message?.content
 if(!answer)throw Error()
 return answer
}

// Accept the single public Firebase client key pasted inside a dashboard snippet.
export function webKey(input){
 const matches=String(input||'').match(/(?<![A-Za-z0-9_-])AIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/g)
 return matches?.length===1?matches[0]:''
}
