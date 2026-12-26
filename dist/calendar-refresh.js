// Isolated from the unlocked vault. Only request a previously granted scope.
if(parent!==window){
 const id=location.hash.slice(1)
 const send=payload=>parent.postMessage({id,...payload},location.origin)
 addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==location.origin||event.data?.id!==id)return
  const scope='https://www.googleapis.com/auth/calendar.events.owned'
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onerror=()=>send({})
  script.onload=()=>google.accounts.oauth2.initTokenClient({
   client_id:webClient,scope:scope+' email',hint:event.data.email,prompt:'none',include_granted_scopes:false,
   error_callback:()=>send({}),callback:r=>send(r.scope?.split(' ').includes(scope)?{token:r.access_token,seconds:r.expires_in}:{})
  }).requestAccessToken()
  document.head.append(script)
 },{once:true})
 send({ready:true})
}
