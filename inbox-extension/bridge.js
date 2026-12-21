let mounted,expires=0,busy=false
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
async function refresh(){
 const panel=document.querySelector('#dsLink')
 if(!panel||busy||document.hidden)return
 busy=true
 try{
  const reports=await chrome.runtime.sendMessage({type:'refresh'})
  if(!reports)throw Error()
  if(!panel.isConnected)return
  const list=[make('strong',reports.length?'Connected tabs · '+reports.length+' · Updated '+new Date().toLocaleTimeString():'Extension ready. Open a mail or WhatsApp tab and choose DS Inbox Link → Connect.')]
  for(const {id,name,rows} of reports){
   const off=make('button','Disconnect')
   off.onclick=async()=>{await chrome.runtime.sendMessage({type:'disconnect',id});refresh()}
   const header=make('div',name+' · '+rows.length+' previews ')
   header.append(off);list.push(header)
   if(!rows.length)list.push(make('p','Select message text on this tab in '+name+', then return here and refresh.'))
   for(const row of rows){
    const choose=make('button',(row.from?row.from+' · ':'')+row.body.slice(0,145))
    choose.style.cssText='display:block;width:100%;text-align:left;margin:5px 0;white-space:normal;overflow-wrap:anywhere'
    choose.onclick=()=>{
     const body=document.querySelector('#inBody'),from=document.querySelector('#inSender')
     if((body.value||from.value)&&!confirm('Replace the current message?'))return
     body.value=row.body;from.value=row.from
     document.querySelector('#inChannel').value=name==='WhatsApp Web'?'WhatsApp':'Email'
     body.focus();body.scrollIntoView({block:'center'})
    }
    list.push(choose)
   }
  }
  const update=make('button','Refresh')
  update.onclick=refresh
  panel.replaceChildren(update,...list)
  mounted=panel;expires=Date.now()+15000
 }catch{panel.textContent='Reload DS to reconnect the extension.'}
 finally{busy=false}
}
function tick(){
 if(document.hidden)return
 const panel=document.querySelector('#dsLink')
 if(panel&&(mounted!==panel||Date.now()>expires&&!panel.matches(':focus-within,:hover')))refresh()
}
setInterval(tick,1000)
document.addEventListener('visibilitychange',refresh)
tick()
