// Free, isolate-local burst protection. No persistent identifiers or request bodies.
export function limiter(){
 const counts=new Map()
 let minute=-1
 return (req,now=Date.now())=>{
  const path=new URL(req.url).pathname
  if(!path.startsWith('/api/'))return
  const current=Math.floor(now/60000)
  if(current!==minute){minute=current;counts.clear()}
  const kind=/^\/api\/(speech|chat)$/.test(path)?'ai':path==='/api/whatsapp/webhook'?'hook':'api'
  const key=kind+':'+(req.headers.get('CF-Connecting-IP')||'unknown')
  const used=(counts.get(key)||0)+1
  if(used>({ai:30,api:240,hook:600})[kind]||(!counts.has(key)&&counts.size>=8192)){
   return Response.json({error:'Request limit reached. Retry next minute.'},{status:429,headers:{'Retry-After':String(60-Math.floor(now/1000)%60),'Cache-Control':'no-store'}})
  }
  counts.set(key,used)
 }
}
