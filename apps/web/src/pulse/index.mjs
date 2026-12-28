export async function pushSchedule(tag){
 if(!data.some(r=>r.kind==='PushConfig')||!tag||locked)return
 const times=pushTimes(),receipt=JSON.stringify([day,times])
 if(pushReceipt===receipt)return
 try{
  const result=await api('push','POST',{action:'schedule',etag:tag,times})
  if(!result.ok)throw Error('Missing schedule receipt')
  pushReceipt=receipt
  pushNotice(result.devices?'Schedule verified · '+result.devices+' device(s)'+(result.lastFailure?' · Last delivery issue '+new Date(result.lastFailure).toLocaleString():''):'No active push devices')
 }catch(e){
  pushNotice('Schedule not verified. '+e.message)
  diagnostic('Schedule notifications',e)
  statusText('Reminder sync failed')
  return false
 }
}
