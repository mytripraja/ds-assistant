// Only called after owner authentication and decryption of the Meta grant.
export async function desk(action,req,query,graph,reply,claim){
 const fail=(error,status=400)=>reply({error},status)
 const pages=await query('me/accounts?fields=id,name,access_token&limit=100')
 if(!Array.isArray(pages.data))return fail('Page list unavailable.',502)
 const list=pages.data.filter(p=>/^\d+$/.test(p.id))
 const get=async(p,path,body)=>{
  if(!p.access_token)throw Error()
  const r=await fetch(graph+p.id+path,{headers:{Authorization:'Bearer '+p.access_token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(12000),...(body?{method:'POST',body:JSON.stringify(body)}:{})})
  const v=await r.json()
  if(!r.ok||v.error)throw Error()
  return v
 }
 if(action==='accounts'){
  const accounts=await Promise.all(list.slice(0,25).map(async p=>{
   const item={id:p.id,name:p.name,available:!!p.access_token}
   try{
    const ig=(await get(p,'?fields=instagram_business_account{id,username}')).instagram_business_account
    if(ig)item.instagram={id:ig.id,name:ig.username}
    }catch{
    try{
     const ig=(await get(p,'?fields=instagram_business_account')).instagram_business_account
     if(ig?.id)item.instagram={id:ig.id}
    }catch{item.unknown=true}
   }
   return item
  }))
  return reply({accounts,more:list.length>25||!!pages.paging?.next})
 }
 const q=await req.json()
 const p=list.find(x=>x.id===q.page)
 if(!p||!p.access_token)return fail('Share this Page with messaging access in Meta.',403)
 const ig=q.channel==='Instagram'
 if(!ig&&q.channel!=='Facebook')return fail('Choose a channel.')
 let self=p.id
 if(ig){
  const account=(await get(p,'?fields=instagram_business_account')).instagram_business_account
  if(!account?.id||account.id!==q.instagram)return fail('Instagram link changed. Refresh accounts.',409)
  self=account.id
 }
 let data
 try{
  data=(await get(p,'/conversations?platform='+(ig?'instagram':'messenger')+'&fields=updated_time,messages.limit(1){id,from,message,created_time}&limit=20')).data
  if(!Array.isArray(data))throw Error()
 }catch{return fail('Check '+(ig?'instagram_manage_messages and the linked professional account':'pages_messaging and Page inbox access')+'.',502)}
 const messages=data.map(c=>{
  const m=c.messages?.data?.[0],from=m?.from?.id,age=Date.now()-Date.parse(m?.created_time)
  return {id:m?.id,from,name:m?.from?.name||m?.from?.username,at:m?.created_time||c.updated_time,text:m?.message||'No text preview',canReply:!!m?.id&&/^\d+$/.test(from)&&from!==self&&from!==p.id&&age>=0&&age<86400000}
 })
 if(action==='inbox')return reply({messages})
 const m=messages.find(x=>x.id===q.id&&x.from===q.to&&x.canReply)
 if(!m||q.approved!==true||typeof q.text!=='string'||!q.text.trim()||q.text.length>1000||!/^([a-f0-9-]{36})$/.test(q.operation))return fail('Review the latest inbound message within 24 hours.',409)
 if(!await claim(q.operation))return fail('Submission already attempted or unavailable. Check the inbox.',409)
 try{
  const v=await get(p,'/messages',{recipient:{id:m.from},message:{text:q.text},...(!ig?{messaging_type:'RESPONSE'}:{})})
  if(typeof v.message_id!=='string'||!v.message_id||v.recipient_id!==m.from)throw Error()
  return reply({id:v.message_id})
 }catch{return fail('Send unverified. Check the native inbox before retrying.',502)}
}
