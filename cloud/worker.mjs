// Private Sites supplies the signed-in identity. No browser credentials are accepted here.
const json=(status,obj)=>Response.json(obj,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(!url.pathname.startsWith('/api/')){
   const path=url.pathname==='/'?'/index.html':url.pathname
   if(typeof embedded!=='undefined'&&Object.hasOwn(embedded,path)){
    const [type,content]=embedded[path]
    return new Response(content,{headers:{'Content-Type':type,'Cache-Control':'no-cache'}})
   }
   if(env.ASSETS)return env.ASSETS.fetch(request)
   return new Response('Unavailable',{status:404})
  }
  const user=request.headers.get('oai-authenticated-user-id')
  if(!user)return json(401,{error:'Sign in again to continue.'})
  if(request.headers.get('X-DS')!=='1'||(request.method!=='GET'&&request.headers.get('Origin')!==url.origin))return json(403,{error:'Use the private DS site.'})
  const path='vaults/'+encodeURIComponent(user)+'.json'
  try{
   if(url.pathname==='/api/status')return json(200,{sync:!!env.BUCKET,ai:!!env.OPENAI_API_KEY})
   if(url.pathname==='/api/vault'&&env.BUCKET){
    if(request.method==='GET'){
     const record=await env.BUCKET.get(path)
     return json(200,record?{etag:record.etag,payload:await record.json()}:{etag:null,payload:null})
    }
    if(request.method==='PUT'){
     if(+request.headers.get('content-length')>2400000)return json(413,{error:'Vault too large.'})
     const {etag,payload}=await request.json()
     const {salt,iv,cipher}=payload
     if((etag!==null&&!/^[a-f0-9-]{16,80}$/i.test(etag))||typeof cipher!=='string'||cipher.length>2300000||cipher.length<24||!/^[A-Za-z0-9+/]+=*$/.test(cipher)||!/^[A-Za-z0-9+/]{22}==$/.test(salt)||!/^[A-Za-z0-9+/]{16}$/.test(iv))return json(400,{error:'Invalid encrypted file.'})
     const result=await env.BUCKET.put(path,JSON.stringify({salt,iv,cipher}),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'}})
     return result?json(200,{etag:result.etag}):json(409,{error:'Another device saved first.'})
    }
   }
   if(url.pathname==='/api/chat'&&request.method==='POST'&&env.OPENAI_API_KEY){
    const {message}=await request.json()
    if(typeof message!=='string'||message.length>1200||!message.trim())return json(400,{error:'Check your message.'})
    const result=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4.1-mini',store:false,input:message,max_output_tokens:500,instructions:'You are DS. Answer concisely. You have no account access and cannot take actions.'})})
    if(!result.ok)return json(502,{error:'Cloud AI unavailable. Check service access and billing.'})
    const response=await result.json()
    return json(200,{answer:response.output?.flatMap(i=>i.content||[]).map(x=>x.text).filter(Boolean).join('\n')||'No text returned.'})
   }
   return json(404,{error:'Service unavailable.'})
  }catch{return json(503,{error:'Service temporarily unavailable.'})}
 }
}
