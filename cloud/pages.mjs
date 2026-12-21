// Pages advanced mode. Only forward DS API calls to the deployed Worker.
const backend='https://ds-assistant.mytripraja.workers.dev'
export default {
 async fetch(request,env){
  const {pathname,origin}=new URL(request.url)
  if(!pathname.startsWith('/api/'))return env.ASSETS.fetch(request)
  const routes={'/api/speech':['POST'],'/api/session':['POST','DELETE'],'/api/config':['GET'],'/api/status':['GET'],'/api/chat':['POST'],'/api/vault':['GET','PUT']}
  if(!routes[pathname]?.includes(request.method))return new Response(null,{status:404})
  if(origin!=='https://assistant.deepusiva.com'||(request.method!=='GET'&&request.headers.get('Origin')!==origin))return new Response(null,{status:403})
  const session=pathname==='/api/session'
  const cookie=(token,age)=>'__Host-ds='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age
  if(session&&request.headers.get('X-DS')!=='1')return new Response(null,{status:403})
  if(session&&request.method==='DELETE')return Response.json({ok:true},{headers:{'Set-Cookie':cookie('',0),'Cache-Control':'no-store'}})
  const headers=new Headers({Origin:backend})
  for(const name of ['X-DS','X-DS-Language','Authorization','Content-Type']){
   if(request.headers.has(name))headers.set(name,request.headers.get(name))
  }
  const saved=request.headers.get('Cookie')?.match(/(?:^|; *)__Host-ds=([A-Za-z0-9_.-]+)(?:;|$)/)?.[1]
  if(!session&&saved&&!headers.has('Authorization'))headers.set('Authorization','Bearer '+saved)
  const token=headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1]
  if(session&&!token)return new Response(null,{status:401})
  const upstream=await fetch(backend+(session?'/api/status':pathname),{method:session?'GET':request.method,headers,body:session?undefined:request.body,redirect:'manual'})
  if(!upstream.headers.get('content-type')?.includes('application/json'))return Response.json({error:'Backend unavailable'},{status:502})
  if((session||pathname==='/api/status')&&upstream.ok&&token){
   const claims=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
   const status=await upstream.json()
   return Response.json({...status,email:claims.email,expires:claims.exp},{headers:{'Cache-Control':'no-store',...(session?{'Set-Cookie':cookie(token,3600)}:{})}})
  }
  return new Response(upstream.body,{status:upstream.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 }
}
