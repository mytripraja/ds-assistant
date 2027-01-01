const origin='https://assistant.deepusiva.com'
const embedded=window.parent!==window
let peer=embedded?window.parent:window.opener,port,timer,timeout
if(embedded)document.querySelector('#oneTab')?.remove()
const pending=new Map()
const connect=document.querySelector('#connect')
const linkState=document.querySelector('#linkState')
function showLink(text,checking=false){
 linkState.hidden=!text
 linkState.textContent=text
 linkState.classList.toggle('checking',checking)
}
let ping=0,lastCheck=0
function checkLink(resume=false){
 if(!port)return
 if(peer.closed)return disconnect('DS Assistant closed. Reconnect to continue.')
 const now=Date.now()
 // Timers can pause with the browser. Probe the approved channel again
 // before declaring a timeout. A ping never counts as user activity.
 if(document.hidden){ping=0;return}
 if(resume||now-lastCheck>30000||now<lastCheck){
  ping=0
  showLink('Checking DS Assistant…',true)
 }
 lastCheck=now
 if(ping&&now-ping>=90000)return disconnect('DS Assistant stopped responding. Reconnect and approve access.')
 if(ping&&now-ping>=10000)showLink('Waiting for DS Assistant…',true)
 if(!ping){ping=now;port.postMessage({path:'ping'})}
}
document.addEventListener('visibilitychange',()=>checkLink(true))
function disconnect(text,path="close"){
 clearInterval(timer);timer=null;clearTimeout(timeout)
 showLink('')
 port?.postMessage({path});port?.close();port=null
 for(const x of pending.values())x.reject(Error('Connection closed'))
 pending.clear()
 connect.textContent='Connect DS Assistant'
 document.querySelector('#start').hidden=false
 document.querySelector('#list').replaceChildren()
 document.querySelector('#status').textContent=text
 document.querySelector('h1').textContent='DS Business'
 window.dispatchEvent(new Event('disconnected'))
}
function request(){
 clearInterval(timer);timer=null;clearTimeout(timeout)
 if(!peer)return
 showLink('Waiting for approval in DS Assistant…',true)
 document.querySelector('#status').textContent='Unlock DS Assistant and approve access in its window. Keep that window open.'
 const ask=()=>{
  if(peer.closed)return disconnect('DS Assistant closed. Reconnect to continue.')
  peer.postMessage('ds-business-request',origin)
 }
 timer=setInterval(ask,900)
 timeout=setTimeout(()=>disconnect('Connection timed out. Sign in to DS Assistant and try again.'),120000)
 ask()
}
connect.onclick=()=>{
 if(port)return disconnect('Disconnected.')
 if(peer&&!peer.closed)peer.focus()
 else peer=window.open(origin+'/#connections','_blank')
 if(!peer)return disconnect('Allow pop-ups to connect DS Assistant.')
 request()
}
window.addEventListener('message',e=>{
 if(e.origin!==origin||!peer||e.source!==peer||port)return
 if(e.data==='ds-business-reconnect'&&!timer)return request()
 if(!timer)return
 if(e.data==='ds-reopen'){
  peer=null
  return disconnect('Assistant restarted. Click Connect DS Assistant to open a fresh link.')
 }
 if(e.data==='ds-locked'||e.data==='ds-signin'){
  document.querySelector('#status').textContent=(e.data==='ds-locked'?'Unlock DS Assistant':'Sign in with Google in DS Assistant')+' in the other tab, then approve access.'
  return
 }
 if(e.data==='ds-business-denied')return disconnect('Access declined.')
 if(e.data!=='ds-business-linked'||!e.ports[0])return
 clearInterval(timer);timer=null;clearTimeout(timeout)
 port=e.ports[0]
 const active=port
 ping=0
 lastCheck=Date.now()
 showLink('DS Assistant connected')
 port.onmessage=({data})=>{
  if(port!==active)return
  if(data.closed)return disconnect('DS Assistant locked or closed. Connect again.')
  ping=0
  if(linkState.classList.contains('checking'))showLink('DS Assistant connected')
  if(data.pong)return
  if(data.reminder){
   window.dispatchEvent(new CustomEvent('ds-reminder',{detail:data.reminder}))
   return
  }
  const x=pending.get(data.id)
  if(!x)return
  pending.delete(data.id)
  if(data.error)x.reject(Error(data.error))
  else x.resolve(data.result)
 }
 connect.textContent=embedded?'Back to DS':'Disconnect'
 document.querySelector('#start').hidden=true
 timer=setInterval(checkLink,10000)
 window.dispatchEvent(new Event('linked'))
})
let lastInput=0
for(const type of ['pointerdown','keydown'])document.addEventListener(type,event=>{
 const now=Date.now()
 if(port&&event.isTrusted&&!document.hidden&&now-lastInput>=1000){
  lastInput=now
  port.postMessage({path:'activity',at:now})
 }
},true)
window.addEventListener('pagehide',()=>disconnect('Disconnected.','reload'))
window.addEventListener('pageshow',event=>{if(event.persisted&&peer&&!peer.closed&&!port)request()})
export function api(path,body){
 if(!port)return Promise.reject(Error('Connect DS Assistant to load your private workspace.'))
 const id=crypto.randomUUID()
 return new Promise((resolve,reject)=>{
  pending.set(id,{resolve,reject})
  port.postMessage({id,path,body})
  setTimeout(()=>{if(pending.delete(id))reject(Error('No response. Check DS Assistant before retrying.'))},45000)
 })
}
export function reminderLabel(parent,x){
 const label=document.createElement('small')
 label.className='dsReminder'
 label.dataset.record=x.id
 label.textContent=x.reminder?'DS reminder · '+x.reminder:''
 parent.append(label)
}
window.addEventListener('ds-reminder',({detail})=>{
 for(const label of document.querySelectorAll('.dsReminder')){
  if(label.dataset.record===detail.id)label.textContent=detail.when?'DS reminder · '+detail.when:''
 }
})
if(peer)request()
