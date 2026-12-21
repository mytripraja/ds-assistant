const btn=document.querySelector('#link'),info=document.querySelector('#status')
async function init(){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
 const site=new URL(tab.url).origin
 const name=({'https://mail.google.com':'Gmail','https://web.whatsapp.com':'WhatsApp Web','https://app.titan.email':'Titan Mail','https://mail.zoho.com':'Zoho Mail','https://mail.zoho.in':'Zoho Mail India','https://mail.zoho.eu':'Zoho Mail EU'})[site]
 document.querySelector('#service').textContent=name||'Open a supported inbox first'
 if(!name){info.textContent='Choose Gmail, WhatsApp Web, Zoho Mail or Titan Mail in this browser.';return}
 const key='ds-'+tab.id
 let connected=(await chrome.storage.session.get(key))[key]
 if(connected){
  try{connected=await chrome.tabs.sendMessage(tab.id,{type:'ping',token:connected.token},{frameId:0})}catch{connected=false}
 }
 btn.textContent=connected?'Disconnect this tab':'Connect '+name
 btn.disabled=false
 btn.onclick=async()=>{
  btn.disabled=true
  try{
   if(connected){await chrome.storage.session.remove(key);info.textContent='Disconnected.'}
   else{
    const token=crypto.randomUUID()
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:['reader.js']})
    const ok=await chrome.tabs.sendMessage(tab.id,{type:'init',site,name,token},{frameId:0})
    if(!ok)throw Error()
    await chrome.storage.session.set({[key]:{name,token}})
    info.textContent='Connected. Leave this tab open. Go to DS Inbox and click Refresh.'
   }
   await init()
  }catch{info.textContent='Reload the source tab and try again.'}
 }
}
init().catch(()=>{info.textContent='Open this extension on a supported message tab.'})
