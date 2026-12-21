chrome.tabs.onRemoved.addListener(id=>chrome.storage.session.remove('ds-'+id))
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(sender.id!==chrome.runtime.id||sender.origin!=='https://assistant.deepusiva.com'||sender.frameId!==0)return
 async function run(){
  if(msg.type==='disconnect')return chrome.storage.session.remove('ds-'+Number(msg.id))
  if(msg.type!=='refresh')return
  const tabs=Object.entries(await chrome.storage.session.get(null)).filter(([k])=>/^ds-\d+$/.test(k))
  const reports=await Promise.all(tabs.map(async([key,{token,name}])=>{
   const id=Number(key.slice(3))
   try{
    const rows=await chrome.tabs.sendMessage(id,{type:'read',token},{frameId:0})
    if(Array.isArray(rows))return {id,name,rows}
   }catch{}
   await chrome.storage.session.remove(key)
  }))
  return reports.filter(Boolean)
 }
 run().then(x=>reply(x||[]),()=>reply(null))
 return true
})
