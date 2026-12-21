// Pages advanced mode. Only forward DS API calls to the deployed Worker.
const backend='https://ds-assistant-web.mytripraja.workers.dev'
export default {
 async fetch(request,env){
  const {pathname,origin}=new URL(request.url)
  if(!pathname.startsWith('/api/'))return env.ASSETS.fetch(request)
  const routes={'/api/config':['GET'],'/api/status':['GET'],'/api/chat':['POST'],'/api/vault':['GET','PUT']}
  if(!routes[pathname]?.includes(request.method))return new Response(null,{status:404})
  if(origin!=='https://assistant.deepusiva.com'||(request.method!=='GET'&&request.headers.get('Origin')!==origin))return new Response(null,{status:403})
  const headers=new Headers({Origin:backend})
  for(const name of ['X-DS','Authorization','Content-Type']){
   if(request.headers.has(name))headers.set(name,request.headers.get(name))
  }
  const upstream=await fetch(backend+pathname,{method:request.method,headers,body:request.body,redirect:'manual'})
  if(!upstream.headers.get('content-type')?.includes('application/json'))return Response.json({error:'Backend unavailable'},{status:502})
  return new Response(upstream.body,{status:upstream.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 }
}
