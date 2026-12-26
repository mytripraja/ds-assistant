(async()=>{
 const label=document.querySelector('p'),btn=document.querySelector('button')
 const [name,id]=location.hash.slice(1).split('/')
 if(name==='GmailSend')services.GmailSend=['gmail.send','Allow sending reviewed Gmail replies from this account.']
 if(name==='TaskCalendar')services.TaskCalendar=['calendar.events.owned','Allow DS to create reminders. Google grants access to view and edit events on calendars you own.']
 try{
  if(!opener||!Object.hasOwn(services,name)||!services[name][0].includes('.')||!id)throw Error()
  const check=await fetch('/api/status',{headers:{'X-DS':'1'},cache:'no-store'})
  if(!check.ok)throw Error()
  document.querySelector('h1').textContent='Connect '+name
  label.textContent=['GmailSend','TaskCalendar'].includes(name)?services[name][1]:services[name][1]+'. Read only for this session. '+(services[name][0].startsWith('drive')?'Google grants metadata access across Drive.':'')
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onerror=()=>label.textContent='Google sign-in could not load.'
  script.onload=()=>{
   const scope='https://www.googleapis.com/auth/'+services[name][0]
   const fail=()=>label.textContent='Access was not granted. Check the OAuth origin, test users and API settings in Google Cloud.'
   const client=google.accounts.oauth2.initTokenClient({client_id:webClient,scope:scope+' email',include_granted_scopes:false,prompt:'select_account',error_callback:fail,callback:r=>{
    if(!r.access_token||!r.scope?.split(' ').includes(scope))return fail()
    opener.postMessage({id,token:r.access_token,seconds:r.expires_in},location.origin)
    window.close()
   }})
   btn.disabled=false
   btn.onclick=()=>client.requestAccessToken()
  }
  document.head.append(script)
 }catch{label.textContent='Sign in to DS and open Connections again.'}
})()
