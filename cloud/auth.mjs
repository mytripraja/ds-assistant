import {configure,collector} from './intelligence.mjs'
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
export class ChatError extends Error {
 constructor(status,message){super(message);this.status=status}
}
export async function ask(provider,message,env,send=fetch,stream=false,options={}){
 const gem=provider==='Gemini'
 if(!gem&&provider!=='Groq')throw new ChatError(400,'Choose Gemini or Groq.')
 const setting=gem?'GEMINI_API_KEY':'GROQ_API_KEY'
 const key=env[setting]?.trim().replace(/^"([^"]+)"$/,'$1')
 if(!key||/[\s{}]/.test(key))throw new ChatError(503,'Check '+setting+' on the ds-assistant Worker. Enter only the key.')
 if(typeof message!=='string'||!message.trim()||message.length>1200)throw new ChatError(400,'Enter a message of 1 to 1,200 characters.')
 const url=gem?'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(env.GEMINI_MODEL||'gemini-3.5-flash-lite')+':generateContent':'https://api.groq.com/openai/v1/chat/completions'
 const data=gem?{contents:[{role:'user',parts:[{text:message}]}],generationConfig:{maxOutputTokens:1200}}:{model:env.GROQ_MODEL||'openai/gpt-oss-120b',messages:[{role:'user',content:message}],max_completion_tokens:1500}
 configure(gem,data,options)
 if(stream&&!gem)data.stream=true
 const endpoint=stream&&gem?url.replace(':generateContent',':streamGenerateContent?alt=sse'):url
 const r=await send(endpoint,{method:'POST',redirect:'manual',headers:{'content-type':'application/json',...(gem?{'x-goog-api-key':key}:{Authorization:'Bearer '+key})},body:JSON.stringify(data)})
 if(!r.ok){
  if(r.status>=300&&r.status<400)throw new ChatError(502,provider+' redirected the request. DS stopped to protect your API key.')
  const detail=(await r.json().catch(()=>null))?.error
  const reason=detail?.details?.find?.(x=>x.reason)?.reason||detail?.code
  if(r.status===429)throw new ChatError(429,provider+' rate limit or quota reached. Check usage or wait before retrying.')
  if(r.status===401||['API_KEY_INVALID','API_KEY_EXPIRED','invalid_api_key'].includes(reason))throw new ChatError(502,provider+' rejected the key. Check '+setting+' in Cloudflare.')
  if(r.status===403||String(reason).startsWith('API_KEY_'))throw new ChatError(502,provider+' denied access. Check project permissions, API restrictions and regional availability.')
  if(r.status===404||reason==='model_decommissioned')throw new ChatError(502,provider+' model unavailable. Check the selected model in the Worker settings.')
  if(r.status===400)throw new ChatError(502,provider+' rejected the request (400). Check the API key and model settings.')
  throw new ChatError(502,provider+' service error ('+r.status+'). Retry later.')
 }
 if(stream&&r.headers.get('content-type')?.includes('text/event-stream'))return textStream(r.body,gem)
 const v=await r.json()
 const pending=collector(gem)
 pending.accept(gem?v.candidates?.[0]:v.choices?.[0])
 const calls=pending.calls()
 if(calls.length)return {calls}
 const answer=gem?v.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(x=>x.text).join(''):v.choices?.[0]?.message?.content
 if(!answer)throw new ChatError(502,v.promptFeedback?.blockReason||v.candidates?.[0]?.finishReason==='SAFETY'?'The provider blocked this request.':provider+' returned no text. Try a shorter question.')
 return answer
}

// Accept the single public Firebase client key pasted inside a dashboard snippet.
export function webKey(input){
 const matches=String(input||'').match(/(?<![A-Za-z0-9_-])AIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/g)
 return matches?.length===1?matches[0]:''
}

export async function transcribe(req,env,send=fetch){
 const key=env.GROQ_API_KEY?.trim().replace(/^"([^"]+)"$/,'$1')
 if(!key)throw new ChatError(503,'Groq speech is not configured.')
 const type=req.headers.get('content-type')?.split(';')[0]
 const ext={'audio/webm':'webm','audio/mp4':'mp4','audio/ogg':'ogg'}[type]
 const lang=req.headers.get('X-DS-Language')||'auto'
 if(!['en','ta','auto'].includes(lang)||typeof ext!=='string')throw new ChatError(400,'Unsupported recording format.')
 const limit=2*1024*1024
 if(Number(req.headers.get('content-length'))>limit)throw new ChatError(413,'Record a shorter clip.')
 const parts=[]
 let size=0
 if(req.body)for await(const part of req.body){
  size+=part.byteLength
  if(size>limit)throw new ChatError(413,'Record a shorter clip.')
  parts.push(part)
 }
 if(size<500)throw new ChatError(400,'No audio detected. Try again.')
 const body=new FormData()
 body.set('file',new Blob(parts,{type}),'voice.'+ext)
 body.set('model','whisper-large-v3')
 body.set('response_format','verbose_json')
 body.set('temperature','0')
 body.set('language','en')
 let terms=''
 try{terms=decodeURIComponent((req.headers.get('X-DS-Vocabulary')||'').slice(0,4000)).replace(/[\r\n]/g,' ').slice(0,360)}catch{}
 body.set('prompt',terms?'Hey DS, DS Assistant. '+terms:'Hey DS, DS Assistant, Deepu Siva, Panchayat office, GoDaddy, domain renewal, vehicle insurance, GST, UPI, Calendar, Meta Ads, WhatsApp, Instagram, Postiz.')
 const response=await send('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body,redirect:'manual'})
 if(!response.ok)throw new ChatError(response.status===429?429:502,response.status===429?'Groq speech limit reached. Try offline dictation.':(response.status===401||response.status===403)?'Check the Groq key and speech permissions.':'Groq speech failed ('+response.status+'). Try a new recording.')
 const v=await response.json()
 if(!v.text?.trim()||v.segments?.length&&v.segments.every(s=>s.no_speech_prob>0.8))throw new ChatError(422,'No clear speech detected. Move closer to the microphone.')
 return v.text.trim()
}

// Forward only visible text, never provider metadata or reasoning.
function textStream(body,gem){
 const tools=collector(gem)
 const decoder=new TextDecoder(),encoder=new TextEncoder()
 let pending='',finished=false
 function line(raw,out){
  if(!raw.startsWith('data:'))return
  const value=raw.slice(5).trim()
  if(value==='[DONE]'){finished=true;return}
  if(!value)return
  const event=JSON.parse(value)
  if(event.error)throw Error('Generation failed')
  const part=gem?event.candidates?.[0]:event.choices?.[0]
  tools.accept(part)
  const text=gem?part?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join(''):part?.delta?.content
  if(text)out.enqueue(encoder.encode(JSON.stringify({text})+'\n'))
  if(part?.finishReason||part?.finish_reason)finished=true
 }
 return body.pipeThrough(new TransformStream({
  transform(chunk,out){
   const lines=(pending+decoder.decode(chunk,{stream:true})).split('\n')
   pending=lines.pop()
   for(const raw of lines)line(raw,out)
  },
  flush(out){
   line(pending+decoder.decode(),out)
   const calls=tools.calls()
   if(calls.length&&finished)out.enqueue(encoder.encode(JSON.stringify({calls})+'\n'))
   if(finished)out.enqueue(encoder.encode('{"done":true}\n'))
  }
 }))
}
